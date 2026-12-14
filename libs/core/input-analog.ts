namespace sensors.internal {

    export const enum DcmMode {
        Keep = 0x2D, // ASCII '-': Keep current state of the pins (no change)
        Float = 0x66, // ASCII 'f': Float / high-impedance mode (all output pins released)
        AllLow = 0x30, // ASCII '0': Pin 5 LOW, Pin 6 LOW (neither pin driven)
        Pin6High = 0x31, // ASCII '1': Pin 5 LOW, Pin 6 HIGH (signal on Pin 6)
        Pin5High = 0x32, // ASCII '2': Pin 5 HIGH, Pin 6 LOW (signal on Pin 5; powers NXT Light LED & Sound dBA filter)
        BothHigh = 0x33 // ASCII '3': Pin 5 HIGH, Pin 6 HIGH (signal on both pins)
    }

    const enum NxtColOff {
        Calibration = 0, // uint32[4][3]
        CalLimits = 48, // uint16[2]
        Crc = 52, // uint16
        ADRaw = 54, // uint16[4]
        SensorRaw = 62, // uint16[4]
        Padding = 70,
        Size = 72
    }

    export const enum AnalogOff {
        InPin1 = 0, // int16[4]
        InPin6 = 8, // int16[4]
        OutPin5 = 16, // int16[4]
        BatteryTemp = 24, // int16
        MotorCurrent = 26, // int16
        BatteryCurrent = 28, // int16
        Cell123456 = 30, // int16
        Pin1 = 32, // int16[300][4]
        Pin6 = 2432, // int16[300][4]
        Actual = 4832, // uint16[4]
        LogIn = 4840, // uint16[4]
        LogOut = 4848, // uint16[4]
        NxtCol = 4856, // uint16[36][4] - NxtColor*4
        OutPin5Low = 5144, // int16[4]
        Updated = 5152, // int8[4]
        InDcm = 5156, // int8[4]
        InConn = 5160, // int8[4]
        OutDcm = 5164, // int8[4]
        OutConn = 5168, // int8[4]
        Size = 5172
    }

    export function setAnalogMode(port: number, type: number, mode: number) {
        if (port < 0) return;
        control.dmesg(`analog set type ${type} mode ${mode} at port ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_NXT_DUMB);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, type);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, mode);
        getAnalogMM().ioctl(0, devcon);
    }

    function writeDcm(port: number, value: number) {
        if (port < 0) return;
        const buf = control.createBuffer(DAL.NUM_INPUTS);
        // '-' keeps the current DCM state for the port
        for (let i = 0; i < DAL.NUM_INPUTS; i++) {
            buf[i] = DcmMode.Keep;
        }
        // '0'..'7' select predefined DCM output configurations
        // 'f' releases (floats) all DCM-controlled output pins
        buf[port] = value;
        getDcmMM().write(buf);
    }

    export class AnalogSensor extends Sensor {

        protected mode: number; // the mode user asked for
        protected realMode: number;
        protected undetectable: boolean; // not all NXT analog sensors can be detected

        constructor(port: number) {
            super(port);
            this.mode = 0;
            this.realMode = 0;
            this.undetectable = false;
        }

        _activated() {
            this._setMode(this.mode);
        }

        protected _setMode(m: number) {
            let v = m | 0;
            this.mode = v;
            if (!this.isActive()) return;
            if (this.realMode != this.mode) {
                // control.dmesg(`_setMode p=${this._port} m: ${this.realMode} -> ${v}`);
                this.realMode = v;
                setAnalogMode(this._port, this._deviceType(), this.mode);
            }
        }

        protected _readPin1() {
            if (!this.undetectable && !this.isActive()) return 0;
            return getAnalogMM().getNumber(NumberFormat.Int16LE, AnalogOff.InPin1 + 2 * this._port);
        }

        protected _readPin6() {
            if (!this.isActive()) return 0;
            return getAnalogMM().getNumber(NumberFormat.Int16LE, AnalogOff.InPin6 + 2 * this._port);
        }

        protected _writeDcm(value: DcmMode) {
            writeDcm(this._port, value);
        }

        _deviceType() {
            return DAL.DEVICE_TYPE_UNKNOWN;
        }
    }
}
