namespace sensors.internal {

    /**
     * Byte offsets in the /dev/lms_iic memory-mapped device structure.
     */
    export const enum IICOff {
        TypeData = 0, // Types[8][4]
        Repeat = 1792, // uint16[300][4]
        Raw = 4192, // int8[32][300][4]
        Actual = 42592, // uint16[4]
        LogIn = 42600, // uint16[4]
        Status = 42608, // int8[4]
        Output = 42612, // int8[32][4]
        OutputLength = 42740, // int8[4]
        Size = 42744
    }

    /**
     * Byte offsets in the IICCTL structure used for kernel I2C mode control.
     */
    const enum IICCtlOff {
        TypeData = 0, // Types
        Port = 56, // int8
        Mode = 57, // int8
        Size = 58
    }

    /**
     * Byte offsets in the IICDAT structure passed to IO.IIC_SETUP for single I2C transactions.
     */
    const enum IICDat {
        Result = 0,  // result
        Port = 4, // int8
        Repeat = 5, // int8
        Time = 6, // int16
        WrLng = 8, // int8
        WrData = 9, // int8[32]
        RdLng = 41, // int8
        RdData = 42, //int8[32]
        Size = 74,
    }

    /**
     * Byte offsets in the IICSTR structure returned by IO.IIC_READ_TYPE_INFO.
     */
    const enum IICStr {
        Port = 0, // int8
        Time = 2, // int16
        Type = 4, // int8
        Mode = 5, // int8
        Manufacturer = 6, // int8[9]
        SensorType = 15, // int[9]
        SetupLng = 24, // int8
        SetupString = 28, // ulong
        PollLng = 32, // int8
        PollString = 36, // ulong
        ReadLng = 40, // int8
        Size = 44
    }

    /**
     * Reads the concatenated 16-byte manufacturer and sensor-type ID string from a kernel I2C sensor on a 0-based port (0..3).
     */
    export function readI2cId(port: number) {
        const buf = output.createBuffer(IICStr.Size);
        buf[IICStr.Port] = port;
        getI2cMM().ioctl(IO.IIC_READ_TYPE_INFO, buf);
        const manufacturer = bufferToString(buf.slice(IICStr.Manufacturer, 8));
        const sensorType = bufferToString(buf.slice(IICStr.SensorType, 8));
        return manufacturer + sensorType;
    }

    /**
     * Configures a kernel I2C sensor type and mode on a 0-based input port (0..3) via IO.IIC_SET_CONN.
     */
    function setI2cMode(port: number, type: number, mode: number) {
        if (port < 0) return;
        control.dmesg(`i2c set type ${type} mode ${mode} at port ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_NXT_IIC);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, type);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, mode);
        getI2cMM().ioctl(IO.IIC_SET_CONN, devcon);
    }

    /**
     * Configures a kernel d_iic write/read transaction on a 0-based port (0..3) via IO.IIC_SETUP.
     * @param repeat number of repetitions (0 = continuous polling, 1 = single-shot, N = repeat N times)
     * @param time polling interval in milliseconds (0 = driver minimum)
     */
    function transactionI2c(port: number, deviceAddress: number, writeBuf: number[], readLen: number, repeat: number = 0, time: number = 0) {
        if (port < 0) return;
        const i2cData = output.createBuffer(IICDat.Size);
        i2cData.setNumber(NumberFormat.Int8LE, IICDat.Port, port);
        i2cData.setNumber(NumberFormat.UInt8LE, IICDat.Repeat, Math.clamp(0, 255, repeat | 0));
        i2cData.setNumber(NumberFormat.Int16LE, IICDat.Time, Math.clamp(0, 32767, time | 0));
        i2cData.setNumber(NumberFormat.Int8LE, IICDat.WrLng, writeBuf.length + 1);
        for (let i = 0; i < writeBuf.length; i++) {
            i2cData.setNumber(NumberFormat.Int8LE, IICDat.WrData + i + 1, writeBuf[i]);
        }
        i2cData.setNumber(NumberFormat.Int8LE, IICDat.WrData, deviceAddress);
        i2cData.setNumber(NumberFormat.Int8LE, IICDat.RdLng, readLen);
        getI2cMM().ioctl(IO.IIC_SETUP, i2cData);
    }

    /**
     * Reads `length` bytes from the latest kernel I2C ring-buffer slot for a 0-based port (0..3), reversing lms2012 byte order.
     */
    function getI2cBytes(port: number, length: number) {
        if (port < 0) return output.createBuffer(length);
        const i2cMM = getI2cMM();
        let index = i2cMM.getNumber(NumberFormat.UInt16LE, IICOff.Actual + port * 2);
        let buf = i2cMM.slice(
            IICOff.Raw + DAL.MAX_DEVICE_DATALENGTH * 300 * port + DAL.MAX_DEVICE_DATALENGTH * index,
            length
        );

        // Reverse
        for (let i = 0; i < length / 2; i++) {
            let c = buf[i];
            buf[i] = buf[length - i - 1];
            buf[length - i - 1] = c;
        }
        return buf;
    }

    /**
     * Reads a typed numeric value at byte offset `off` from the latest kernel I2C buffer on a 0-based port (0..3).
     */
    function getI2cNumber(length: number, format: NumberFormat, off: number, port: number) {
        return getI2cBytes(port, length).getNumber(format, off);
    }

    /**
     * Base class for standard kernel-managed NXT/EV3 I2C sensors (10 kHz d_iic driver).
     */
    export class I2cSensor extends Sensor {

        protected mode: number; // the mode user asked for
        protected realMode: number; // the mode the hardware is in
        private readLength: number;

        constructor(port: number) {
            super(port);
            this.mode = 0;
            this.realMode = 0;
            this.readLength = 1;
        }

        _activated() {
            this.realMode = 0;
            this._setMode(this.mode);
        }

        /**
         * Requests a hardware I2C mode and applies it if this sensor is active.
         */
        protected _setMode(m: number) {
            let v = m | 0;
            this.mode = v;
            if (!this.isActive()) return;
            if (this.realMode != this.mode) {
                this.realMode = v;
                setI2cMode(this._port, this._deviceType(), v);
            }
        }

        /**
         * Returns the latest kernel I2C read buffer (or zeroed buffer if inactive).
         */
        getBytes(): Buffer {
            return getI2cBytes(this.isActive() ? this._port : -1, this.readLength);
        }

        /**
         * Reads a typed numeric value at byte offset `off` from the latest kernel I2C data (or 0 if inactive).
         */
        getNumber(fmt: NumberFormat, off: number) {
            if (!this.isActive()) return 0;
            return getI2cNumber(this.readLength, fmt, off, this._port);
        }

        /**
         * Sends a kernel d_iic write/read transaction to `deviceAddress` and stores the expected read length.
         * @param deviceAddress 7-bit I2C slave address
         * @param write bytes to write
         * @param read number of bytes to read back
         * @param repeat number of repetitions (0 = continuous polling, 1 = single-shot)
         * @param time polling interval in milliseconds (0 = driver minimum)
         */
        transaction(deviceAddress: number, write: number[], read: number, repeat: number = 0, time: number = 0) {
            this.readLength = read;
            transactionI2c(this._port, deviceAddress, write, read, repeat, time);
        }

        _deviceType() {
            return DAL.DEVICE_TYPE_IIC_UNKNOWN;
        }

        /**
         * Returns the 16-byte manufacturer+type ID string matched against kernel I2C auto-detection.
         */
        _i2cId() {
            return '';
        }
    }

    export const i2cSensor1 = new I2cSensor(1);
    export const i2cSensor2 = new I2cSensor(2);
    export const i2cSensor3 = new I2cSensor(3);
    export const i2cSensor4 = new I2cSensor(4);
}
