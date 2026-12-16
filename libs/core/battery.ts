namespace sensors.internal {

    const ADC_REF = 5000; // [mV] maximal value on ADC
    const ADC_RES = 4095; // [CNT] maximal count on ADC

    // See c_ui.c: use production EV3 (EP2 V0.40+ / V0.60) constants instead of
    // pre-production FINAL/FINALB (V0.20-V0.30) prototype shunts, which were never sold.
    const SHUNT_IN = 0.05; // [Ohm] Battery current sense shunt resistor (EP2 V0.40+ / production EV3 V0.60)
    const AMP_CIN = 15.0; // [Times] Battery current sense amplifier gain (EP2 V0.40+ / production EV3 V0.60)

    const SHUNT_OUT = 0.055; // [Ohm] Motor current sense shunt resistor (FINAL/FINALB prototypes only)
    const AMP_COUT = 19.0; // [Times] Motor current sense amplifier gain (FINAL/FINALB prototypes only)

    const VCE = 0.05; // [V] Voltage drop across the power switch transistor (added to battery voltage)
    const AMP_VIN = 0.5; // [Times] Battery voltage divider gain

    const AVR_CIN = 300; // Exponential moving average window (samples) for battery current
    const AVR_COUT = 30; // Exponential moving average window (samples) for motor current
    const AVR_VIN = 30; // Exponential moving average window (samples) for battery voltage

    // lms2012
    const BATT_INDICATOR_HIGH = 7500; // Battery indicator high [mV]
    const BATT_INDICATOR_LOW = 6200; // Battery indicator low [mV]
    const ACCU_INDICATOR_HIGH = 7500; // Rechargeable battery indicator high [mV]
    const ACCU_INDICATOR_LOW = 7100; // Rechargeable battery indicator low [mV]

    /**
     * Computed EV3 battery telemetry (charge percentage, voltage, battery current, and motor current).
     */
    export interface BatteryInfo {
        level: number;
        current: number;
        voltage: number;
        motorCurrent: number;
    }

    let powerMM: MMap;
    let batteryAdcCounts: {
        batteryCurrent: number;
        motorCurrent: number;
        voltage: number;
    };
    let batteryMinMv: number;
    let batteryMaxMv: number;

    /**
     * Converts a raw 12-bit EV3 ADC count (0..4095) into volts.
     */
    function countsToVolts(counts: number): number {
        return ((counts * ADC_REF) / (ADC_RES * 1000.0));
    }

    /**
     * Samples battery voltage and current ADC channels from /dev/lms_analog and updates the exponential moving average.
     */
    function updateBatteryInfo() {
        const analogMM = getAnalogMM();
        const batteryCurrent = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.BatteryCurrent);
        const motorCurrent = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.MotorCurrent);
        const voltage = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.Cell123456);
        if (!batteryAdcCounts) {
            batteryMinMv = BATT_INDICATOR_LOW;
            batteryMaxMv = BATT_INDICATOR_HIGH;
            if (!powerMM) {
                powerMM = control.mmap("/dev/lms_power", 2, 0);
            }
            if (powerMM) {
                const accu = powerMM.getNumber(NumberFormat.UInt8LE, 0);
                if (accu > 0) {
                    control.dmesg("rechargeable battery");
                    batteryMinMv = ACCU_INDICATOR_LOW;
                    batteryMaxMv = ACCU_INDICATOR_HIGH;
                }
            }
            batteryAdcCounts = {
                batteryCurrent: batteryCurrent,
                motorCurrent: motorCurrent,
                voltage: voltage
            };
            // update in background
            control.runInParallel(() => forever(updateBatteryInfo));
        } else {
            batteryAdcCounts.batteryCurrent = ((batteryAdcCounts.batteryCurrent * (AVR_CIN - 1)) + batteryCurrent) / AVR_CIN;
            batteryAdcCounts.motorCurrent = ((batteryAdcCounts.motorCurrent * (AVR_COUT - 1)) + motorCurrent) / AVR_COUT;
            batteryAdcCounts.voltage = ((batteryAdcCounts.voltage * (AVR_VIN - 1)) + voltage) / AVR_VIN;
        }
    }

    /**
     * Returns the current filtered battery charge percentage, voltage (V), battery current (A), and motor current (A).
     */
    export function getBatteryInfo(): BatteryInfo {
        if (!batteryAdcCounts) updateBatteryInfo();

        const shuntInVolts = countsToVolts(batteryAdcCounts.batteryCurrent) / AMP_CIN;
        const batteryVolts = countsToVolts(batteryAdcCounts.voltage) / AMP_VIN + shuntInVolts + VCE;
        const batteryCurrent = shuntInVolts / SHUNT_IN;
        const shuntOutVolts = countsToVolts(batteryAdcCounts.motorCurrent) / AMP_COUT;
        const motorCurrent = shuntOutVolts / SHUNT_OUT;
        const level = Math.max(0, Math.min(100, Math.floor((batteryVolts * 1000.0 - batteryMinMv)
            / (batteryMaxMv - batteryMinMv) * 100)));

        return {
            level: level,
            voltage: batteryVolts,
            current: batteryCurrent,
            motorCurrent: motorCurrent
        };
    }
}

const enum BatteryProperty {
    //% block="level (%)"
    Level,
    //% block="current (I)"
    Current,
    //% block="voltage (V)"
    Voltage
}

namespace brick {

    /**
     * Returns the current battery level
     */
    //% blockId=brickBatteryLevel
    //% block="battery level"
    //% deprecated=true
    //% blockHidden=true
    //% group="Battery"
    //% help=brick/battery-level
    export function batteryLevel(): number {
        const info = sensors.internal.getBatteryInfo();
        return info.level;
    }

    /**
     * Returns information about the battery
     */
    //% blockId=brickBatteryProperty
    //% block="battery %property"
    //% group="Battery"
    //% blockGap=8
    //% help=brick/battery-property
    export function batteryInfo(property: BatteryProperty): number {
        const info = sensors.internal.getBatteryInfo();
        switch (property) {
            case BatteryProperty.Level: return info.level;
            case BatteryProperty.Current: return info.current;
            case BatteryProperty.Voltage: return info.voltage;
            default: return 0;
        }
    }
}
