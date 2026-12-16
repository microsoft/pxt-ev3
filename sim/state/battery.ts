namespace pxsim {

    const ADC_REF_MV = 5000; // [mV] ADC full-scale reference voltage
    const ADC_MAX_COUNT = 4095; // [CNT] Maximum 12-bit ADC count

    // Production EV3 (EP2) battery telemetry scaling (matches libs/core/battery.ts)
    const SHUNT_IN_OHMS = 0.05; // [Ohm] Battery current sense shunt resistor (EP2 V0.40+ / production EV3 V0.60)
    const AMP_CIN = 15.0; // [Times] Battery current sense amplifier gain (EP2 V0.40+ / production EV3 V0.60)
    const SHUNT_OUT_OHMS = 0.055; // [Ohm] Motor current sense shunt resistor (matches libs/core/battery.ts)
    const AMP_COUT = 19.0; // [Times] Motor current sense amplifier gain (matches libs/core/battery.ts)
    const VCE_VOLTS = 0.05; // [V] Voltage drop across the power switch transistor
    const AMP_VIN = 0.5; // [Times] Battery voltage divider gain

    // Simulated EV3 brick power profile
    const BATTERY_TEMP_C = 21; // [C] Simulated ambient battery pack temperature
    const IDLE_CURRENT_AMPS = 0.17; // [A] Base EV3 brick idle current with screen on and no load
    const SENSOR_CURRENT_AMPS = 0.01; // [A] Estimated draw per connected input sensor
    const LARGE_MOTOR_FREE_AMPS = 0.15; // [A] Free-running EV3 Large Motor draw at 100% drive
    const MEDIUM_MOTOR_FREE_AMPS = 0.10; // [A] Free-running EV3 Medium Motor draw at 100% drive
    const LARGE_MOTOR_STALL_AMPS = 0.70; // [A] Stalled EV3 Large Motor draw when held manually at 100% drive
    const MEDIUM_MOTOR_STALL_AMPS = 0.40; // [A] Stalled EV3 Medium Motor draw when held manually at 100% drive
    const BATTERY_OCV_VOLTS = 7.62; // [V] Open-circuit voltage of fresh 6xAA cells (Cell1..6)
    const BATTERY_INTERNAL_OHMS = 0.70; // [Ohm] Equivalent internal resistance causing voltage sag under load

    export interface BatteryAdcSample {
        temp: number;
        motorCurrent: number;
        batteryCurrent: number;
        cell123456: number;
    }

    /**
     * Simulates EV3 battery voltage, current, and motor current ADC channels from active sensors and motors.
     */
    export class EV3BatteryState {

        private voltsToAdcCounts(volts: number): number {
            return Math.round(math.clamp(0, ADC_MAX_COUNT, (volts * 1000 * ADC_MAX_COUNT) / ADC_REF_MV));
        }

        /**
         * Samples simulated 12-bit ADC counts for /dev/lms_analog battery telemetry fields.
         */
        sampleAdc(board: EV3Board = ev3board()): BatteryAdcSample {
            let sensorCurrentAmps = 0;
            for (const node of board.getInputNodes()) {
                if (node && node.getInterface() !== DeviceInterface.None) {
                    sensorCurrentAmps += SENSOR_CURRENT_AMPS;
                }
            }

            let motorCurrentAmps = 0;
            for (const motor of board.getMotors()) {
                if (!motor) continue;
                const driveRatio = Math.min(1, Math.abs(motor.getDriveSpeed()) / 100);
                if (driveRatio <= 0) continue;
                const peakAmps = motor.isStalled()
                    ? (motor.isLarge() ? LARGE_MOTOR_STALL_AMPS : MEDIUM_MOTOR_STALL_AMPS)
                    : (motor.isLarge() ? LARGE_MOTOR_FREE_AMPS : MEDIUM_MOTOR_FREE_AMPS);
                motorCurrentAmps += driveRatio * peakAmps;
            }

            const batteryCurrentAmps = IDLE_CURRENT_AMPS + sensorCurrentAmps + motorCurrentAmps;
            const shuntInVolts = batteryCurrentAmps * SHUNT_IN_OHMS;
            const batteryVolts = Math.max(0, BATTERY_OCV_VOLTS - batteryCurrentAmps * BATTERY_INTERNAL_OHMS);
            const cellAdcVolts = (batteryVolts - shuntInVolts - VCE_VOLTS) * AMP_VIN;

            return {
                temp: BATTERY_TEMP_C,
                motorCurrent: this.voltsToAdcCounts(motorCurrentAmps * SHUNT_OUT_OHMS * AMP_COUT),
                batteryCurrent: this.voltsToAdcCounts(shuntInVolts * AMP_CIN),
                cell123456: this.voltsToAdcCounts(cellAdcVolts)
            };
        }
    }
}
