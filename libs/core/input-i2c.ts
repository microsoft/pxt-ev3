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

    
    /**
     * Fast userspace /dev/mem GPIO I2C (TI AM1808, native C++ transfer via sensors::__fastI2cTransfer)
    */
    const FAST_I2C_SYSCFG0_PHYS = 0x01C14000;
    const FAST_I2C_GPIO_PHYS = 0x01E26000;
    const FAST_I2C_PAGE_SIZE = 4096;

    const FAST_I2C_KICK0R_OFF = 0x38;
    const FAST_I2C_KICK1R_OFF = 0x3C;
    const FAST_I2C_KICK0R_UNLOCK = 0x83E70B13;
    const FAST_I2C_KICK1R_UNLOCK = 0x95A4F1E0;
    const FAST_I2C_PINMUX_BASE = 0x120;

    // AM1808 GPIO bank-pair base offsets (bank 2k = bits 0..15, bank 2k+1 = bits 16..31)
    const FAST_I2C_BANK01_OFF = 0x10;
    const FAST_I2C_BANK67_OFF = 0x88;
    const FAST_I2C_BANK8_OFF = 0xB0;

    const FAST_I2C_REG_DIR = 0x00;
    const FAST_I2C_REG_OUT_DATA = 0x04;
    const FAST_I2C_REG_SET_DATA = 0x08;
    const FAST_I2C_REG_CLR_DATA = 0x0C;
    const FAST_I2C_REG_IN_DATA = 0x10;

    // FINALB/FINAL hardware revisions route Port 4 Pin 5 (DIGID0) to GP1_13 (EP2 uses GP0_1)
    const FAST_I2C_GP1_13_BANK_OFF = 0x10;
    const FAST_I2C_GP1_13_MASK = (1 << 29);

    interface FastI2cPinSpec {
        bankOff: number;
        mask: number;
        muxOff: number;
        muxAnd: number;
        muxOr: number;
    }

    interface FastI2cPortPins {
        buf: FastI2cPinSpec;  // Active-low buffer enable for Pin 5 I2C_CLK driver
        scl: FastI2cPinSpec;  // Pin 5 I2C_CLK output (routed through buffer when buf=0)
        pin5: FastI2cPinSpec; // Pin 5 direct GPIO sense (clock stretching)
        sda: FastI2cPinSpec;  // Pin 6 direct GPIO open-drain SDA
    }

    /**
     * Diagnostic counters and timing metrics for a FastI2cSensor instance.
     */
    export interface FastI2cStats {
        hwAvailable: boolean;
        freqKhz: number;
        okCount: number;
        nackCount: number;
        stretchTimeouts: number;
        lastDurationUs: number;
        nativeReadsPerUs: number;
    }

    let fastI2cHwChecked = false;
    let fastI2cHwAvailable = false;
    let fastI2cGpioMM: MMap;
    let fastI2cSyscfg0MM: MMap;

    /**
     * Builds an AM1808 GPIO bank/bit and SYSCFG0 PINMUX descriptor for a single SoC pin.
     */
    function fastI2cPin(bank: number, num: number, muxReg: number, muxAnd: number, muxOr: number): FastI2cPinSpec {
        let bankOff = FAST_I2C_BANK01_OFF;
        if (bank >= 6 && bank <= 7) bankOff = FAST_I2C_BANK67_OFF;
        else if (bank === 8) bankOff = FAST_I2C_BANK8_OFF;
        const bit = ((bank & 1) << 4) + num;
        return {
            bankOff: bankOff,
            mask: (1 << bit),
            muxOff: FAST_I2C_PINMUX_BASE + (muxReg << 2),
            muxAnd: muxAnd,
            muxOr: muxOr
        };
    }

    // Production EV3 (EP2 / V1.00 MP) input port pin routing (matches lms2012 EP2_IicPortPin & d_analog)
    const FAST_I2C_PORT_PINS: FastI2cPortPins[] = [
        {
            // Port 1: BUF=GP8_11, SCL=GP1_0, PIN5=GP0_2, SDA=GP0_15
            buf: fastI2cPin(8, 11, 18, 0xF0FFFFFF, 0x08000000),
            scl: fastI2cPin(1, 0, 4, 0x0FFFFFFF, 0x80000000),
            pin5: fastI2cPin(0, 2, 1, 0xFF0FFFFF, 0x00800000),
            sda: fastI2cPin(0, 15, 0, 0xFFFFFFF0, 0x00000008)
        },
        {
            // Port 2: BUF=GP8_14, SCL=GP8_3, PIN5=GP0_14, SDA=GP0_13
            buf: fastI2cPin(8, 14, 18, 0xFFFF0FFF, 0x00008000),
            scl: fastI2cPin(8, 3, 3, 0xFF0FFFFF, 0x00400000),
            pin5: fastI2cPin(0, 14, 0, 0xFFFFFF0F, 0x00000080),
            sda: fastI2cPin(0, 13, 0, 0xFFFFF0FF, 0x00000800)
        },
        {
            // Port 3: BUF=GP7_9, SCL=GP1_12, PIN5=GP0_12, SDA=GP1_14
            buf: fastI2cPin(7, 9, 17, 0xFFFFFFF0, 0x00000008),
            scl: fastI2cPin(1, 12, 2, 0xFFFF0FFF, 0x00004000),
            pin5: fastI2cPin(0, 12, 0, 0xFFFF0FFF, 0x00008000),
            sda: fastI2cPin(1, 14, 2, 0xFFFFFF0F, 0x00000040)
        },
        {
            // Port 4: BUF=GP7_10, SCL=GP1_11, PIN5=GP0_1, SDA=GP1_15
            buf: fastI2cPin(7, 10, 16, 0x0FFFFFFF, 0x80000000),
            scl: fastI2cPin(1, 11, 2, 0xFFF0FFFF, 0x00040000),
            pin5: fastI2cPin(0, 1, 1, 0xF0FFFFFF, 0x08000000),
            sda: fastI2cPin(1, 15, 2, 0xFFFFFFF0, 0x00000008)
        }
    ];

    /**
     * Claims an input port for userspace /dev/mem fast I2C and tells kernel d_iic to idle on that port.
     */
    export function claimFastI2cPort(port: number) {
        if (port < 0 || port >= DAL.NUM_INPUTS) return;
        detachFastI2cPort(port);
        const devcon = getDevcon();
        const inConn = getAnalogMM().slice(AnalogOff.InConn, DAL.NUM_INPUTS);
        for (let p = 0; p < DAL.NUM_INPUTS; p++) {
            if (isFastI2cPortClaimed(p)) {
                devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + p, DAL.CONN_NONE);
                devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + p, 0);
                devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + p, 0);
            } else {
                devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + p, inConn[p]);
            }
        }
        getI2cMM().ioctl(IO.IIC_SET_CONN, devcon);
    }

    /**
     * Maps AM1808 GPIO and SYSCFG0 physical registers via /dev/mem once and verifies real EV3 hardware.
     */
    function initFastI2cHardware(): boolean {
        if (fastI2cHwChecked) return fastI2cHwAvailable;
        fastI2cHwChecked = true;

        fastI2cGpioMM = control.mmap("/dev/mem", FAST_I2C_PAGE_SIZE, FAST_I2C_GPIO_PHYS);
        fastI2cSyscfg0MM = control.mmap("/dev/mem", FAST_I2C_PAGE_SIZE, FAST_I2C_SYSCFG0_PHYS);

        // On simulator, /dev/mem is mocked and GPIO REV register (offset 0) reads 0.
        if (!fastI2cGpioMM || !fastI2cSyscfg0MM || fastI2cGpioMM.getNumber(NumberFormat.Int32LE, 0) === 0) {
            fastI2cHwAvailable = false;
            return false;
        }

        fastI2cHwAvailable = true;
        return true;
    }

    /**
     * Updates a single SYSCFG0 PINMUX register field to route the specified pin to GPIO mode.
     */
    function applyFastI2cPinmux(spec: FastI2cPinSpec) {
        let v = fastI2cSyscfg0MM.getNumber(NumberFormat.Int32LE, spec.muxOff);
        v = (v & spec.muxAnd) | spec.muxOr;
        fastI2cSyscfg0MM.setNumber(NumberFormat.Int32LE, spec.muxOff, v);
    }

    /**
     * High-speed /dev/mem GPIO bit-banged I2C sensor base class for a single EV3 input port.
     */
    export class FastI2cSensor extends Sensor {

        private readonly fastI2cPins: FastI2cPortPins;

        private readonly bufDirOff: number;
        private readonly bufOutOff: number;
        private readonly bufClrOff: number;
        private readonly bufMask: number;

        private readonly sclDirOff: number;
        private readonly sclSetOff: number;
        private readonly sclClrOff: number;
        private readonly sclMask: number;

        private readonly pin5DirOff: number;
        private pin5BankOff: number;
        private pin5InOff: number;
        private pin5Mask: number;

        private readonly sdaDirOff: number;
        private readonly sdaClrOff: number;
        private readonly sdaInOff: number;
        private readonly sdaMask: number;

        private fastI2cInitialized = false;
        private freqKhz = 100;

        private fastI2cOkCount = 0;
        private fastI2cNackCount = 0;
        private stretchTimeouts = 0;
        private lastDurationUs = 0;

        private readonly oneByteBuf: Buffer;
        private readonly twoByteBuf: Buffer;
        private readonly cfgBuf: Buffer;
        private readonly emptyBuf: Buffer;

        constructor(port: number) {
            super(port);
            this.fastI2cPins = FAST_I2C_PORT_PINS[this._port];

            this.bufDirOff = this.fastI2cPins.buf.bankOff + FAST_I2C_REG_DIR;
            this.bufOutOff = this.fastI2cPins.buf.bankOff + FAST_I2C_REG_OUT_DATA;
            this.bufClrOff = this.fastI2cPins.buf.bankOff + FAST_I2C_REG_CLR_DATA;
            this.bufMask = this.fastI2cPins.buf.mask;

            this.sclDirOff = this.fastI2cPins.scl.bankOff + FAST_I2C_REG_DIR;
            this.sclSetOff = this.fastI2cPins.scl.bankOff + FAST_I2C_REG_SET_DATA;
            this.sclClrOff = this.fastI2cPins.scl.bankOff + FAST_I2C_REG_CLR_DATA;
            this.sclMask = this.fastI2cPins.scl.mask;

            this.pin5DirOff = this.fastI2cPins.pin5.bankOff + FAST_I2C_REG_DIR;
            this.pin5BankOff = this.fastI2cPins.pin5.bankOff;
            this.pin5InOff = this.fastI2cPins.pin5.bankOff + FAST_I2C_REG_IN_DATA;
            this.pin5Mask = this.fastI2cPins.pin5.mask;

            this.sdaDirOff = this.fastI2cPins.sda.bankOff + FAST_I2C_REG_DIR;
            this.sdaClrOff = this.fastI2cPins.sda.bankOff + FAST_I2C_REG_CLR_DATA;
            this.sdaInOff = this.fastI2cPins.sda.bankOff + FAST_I2C_REG_IN_DATA;
            this.sdaMask = this.fastI2cPins.sda.mask;

            this.oneByteBuf = control.createBuffer(1);
            this.twoByteBuf = control.createBuffer(2);
            this.cfgBuf = control.createBuffer(44);
            this.emptyBuf = control.createBuffer(0);
            this.syncFastI2cCfg();
        }

        _deviceType() {
            return DAL.DEVICE_TYPE_IIC_UNKNOWN;
        }

        _activated() {
            // FastI2cSensor drives the port via /dev/mem; keep kernel d_iic inactive
        }

        _i2cId(): string {
            // Never match kernel d_iic device IDs so detectDevices() leaves this sensor alone
            return "__fast_i2c__";
        }

        isActive(): boolean {
            return this.fastI2cInitialized || isFastI2cPortClaimed(this._port);
        }

        private syncFastI2cCfg() {
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 0, this.fastI2cPins.scl.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 4, this.sclMask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 8, this.pin5BankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 12, this.pin5Mask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 16, this.fastI2cPins.sda.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 20, this.sdaMask);
            // Half-period in 0.1 us units (100 kHz -> 50 = 5.0 us, 50 kHz -> 100 = 10.0 us)
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 24, Math.max(10, Math.round(5000 / this.freqKhz)));
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, 0);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 32, 2000);
        }

        /**
         * Claims the port from kernel d_iic and configures AM1808 PINMUX and GPIO direction.
         */
        fastI2cInit(): boolean {
            if (!initFastI2cHardware()) return false;
            if (!this.fastI2cInitialized) {
                this.fastI2cInitialized = true;
                // Stop kernel d_iic state machine on this port so it cannot interfere on its 2ms/10s loops.
                claimFastI2cPort(this._port);
                pause(5); // Wait > 2ms for d_iic Device1TimerInterrupt1 to execute IIC_EXIT -> IIC_IDLE.
                this.configureFastI2cHardware();
            } else if (this.needsFastI2cReconfig()) {
                this.configureFastI2cHardware();
            }
            return true;
        }

        private needsFastI2cReconfig(): boolean {
            const bufIsInput = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0;
            // Kernel d_analog InputPortFloat() disables the buffer via SET_DATA (OUT_DATA=1) without changing DIR
            const bufIsDisabled = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0;
            const sclIsInput = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & this.sclMask) !== 0;
            return bufIsInput || bufIsDisabled || sclIsInput;
        }

        private configureFastI2cHardware() {
            fastI2cSyscfg0MM.setNumber(NumberFormat.UInt32LE, FAST_I2C_KICK0R_OFF, FAST_I2C_KICK0R_UNLOCK);
            fastI2cSyscfg0MM.setNumber(NumberFormat.UInt32LE, FAST_I2C_KICK1R_OFF, FAST_I2C_KICK1R_UNLOCK);
            applyFastI2cPinmux(this.fastI2cPins.buf);
            applyFastI2cPinmux(this.fastI2cPins.scl);
            applyFastI2cPinmux(this.fastI2cPins.pin5);
            applyFastI2cPinmux(this.fastI2cPins.sda);

            // Pin 5 direct sense: input (never drives, only reads Pin 5 state for clock stretching)
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.pin5DirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5DirOff) | this.pin5Mask);

            // SDA (Pin 6): open-drain idle HIGH (latch=0, dir=input)
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);

            // SCL (I2C_CLK): output HIGH
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclDirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & ~this.sclMask);

            // BUF_ENA: active-low output (0 = buffer enabled)
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.bufClrOff, this.bufMask);
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.bufDirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & ~this.bufMask);

            // On Port 4, detect FINALB/FINAL hardware where DIGID0 sense is GP1_13 instead of EP2's GP0_1
            if (this._port === 3) {
                fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
                control.waitMicros(20);
                const ep2Low = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.fastI2cPins.pin5.bankOff + FAST_I2C_REG_IN_DATA) & this.fastI2cPins.pin5.mask) === 0;
                const finalbLow = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, FAST_I2C_GP1_13_BANK_OFF + FAST_I2C_REG_IN_DATA) & FAST_I2C_GP1_13_MASK) === 0;
                fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
                control.waitMicros(50);
                const ep2High = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.fastI2cPins.pin5.bankOff + FAST_I2C_REG_IN_DATA) & this.fastI2cPins.pin5.mask) !== 0;
                const finalbHigh = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, FAST_I2C_GP1_13_BANK_OFF + FAST_I2C_REG_IN_DATA) & FAST_I2C_GP1_13_MASK) !== 0;
                if (!(ep2Low && ep2High) && finalbLow && finalbHigh) {
                    this.pin5BankOff = FAST_I2C_GP1_13_BANK_OFF;
                    this.pin5InOff = FAST_I2C_GP1_13_BANK_OFF + FAST_I2C_REG_IN_DATA;
                    this.pin5Mask = FAST_I2C_GP1_13_MASK;
                }
            }
            this.syncFastI2cCfg();
        }

        /**
         * Sets target I2C clock frequency in kHz (10..400, default 100 kHz).
         */
        setFrequency(freqKhz: number) {
            this.freqKhz = Math.clamp(10, 400, freqKhz | 0);
            this.syncFastI2cCfg();
        }

        private fastI2cTransferRaw(addr7: number, writeBuf: Buffer, readBuf: Buffer, flags: number): number {
            if (!this.fastI2cInit()) return -1;

            const tStart = control.micros();
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, flags);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 36, addr7 & 0x7F);
            const rc = sensors.__fastI2cTransfer(
                fastI2cGpioMM,
                this.cfgBuf,
                writeBuf ? writeBuf : this.emptyBuf,
                readBuf ? readBuf : this.emptyBuf
            );
            this.lastDurationUs = control.micros() - tStart;
            if (rc === 0) {
                this.fastI2cOkCount++;
            } else {
                this.fastI2cNackCount++;
                if (rc === -3) {
                    this.stretchTimeouts++;
                }
            }
            return rc;
        }

        /**
         * Performs an I2C write-then-read (Repeated START) transaction natively in C++ with zero heap allocations.
         * @param addr7 7-bit I2C slave address
         * @param writeBuf bytes to write (can be null/empty for read-only)
         * @param readBuf destination buffer for bytes to read (can be null/empty for write-only)
         */
        transaction(addr7: number, writeBuf: Buffer, readBuf: Buffer): boolean {
            return this.fastI2cTransferRaw(addr7, writeBuf, readBuf, 0) === 0;
        }

        /**
         * Performs an I2C write ending in STOP, waits stopGapUs microseconds natively, then performs a separate read.
         * Returns 0 on success, -2 bus stuck low, -3 SCL timeout, -4 write NACK, -5 read NACK.
         */
        transferStopRead(addr7: number, writeBuf: Buffer, readBuf: Buffer, stopGapUs: number = 60): number {
            const gap = Math.clamp(0, 5000, stopGapUs | 0);
            return this.fastI2cTransferRaw(addr7, writeBuf, readBuf, 1 | (gap << 8));
        }

        /**
         * Returns calibrated native C++ GPIO reads per microsecond.
         */
        nativeReadsPerUs(): number {
            return this.cfgBuf.getNumber(NumberFormat.UInt32LE, 40) / 16;
        }

        /**
         * Writes a buffer of bytes to the 7-bit I2C slave address.
         */
        writeBuffer(addr7: number, buf: Buffer): boolean {
            return this.transaction(addr7, buf, null);
        }

        /**
         * Reads `len` bytes from the 7-bit I2C slave address (returns zeroed buffer on failure).
         */
        readBuffer(addr7: number, len: number): Buffer {
            const out = control.createBuffer(Math.max(0, len | 0));
            if (len <= 0) return out;
            if (!this.transaction(addr7, null, out)) {
                out.fill(0);
            }
            return out;
        }

        /**
         * Writes a single 8-bit `value` to register `reg` of the 7-bit I2C slave address.
         */
        writeRegister(addr7: number, reg: number, value: number): boolean {
            this.twoByteBuf[0] = reg & 0xFF;
            this.twoByteBuf[1] = value & 0xFF;
            return this.transaction(addr7, this.twoByteBuf, null);
        }

        /**
         * Reads `len` consecutive bytes starting at register `reg` of the 7-bit I2C slave address.
         */
        readRegisters(addr7: number, reg: number, len: number): Buffer {
            const out = control.createBuffer(Math.max(0, len | 0));
            if (len <= 0) return out;
            this.oneByteBuf[0] = reg & 0xFF;
            if (!this.transaction(addr7, this.oneByteBuf, out)) {
                out.fill(0);
            }
            return out;
        }

        /**
         * Scans 7-bit I2C addresses 0x01..0x77 natively and returns responding addresses.
         */
        scan(): number[] {
            const found: number[] = [];
            if (!this.fastI2cInit()) return found;
            for (let addr = 0x01; addr <= 0x77; addr++) {
                const rc = this.fastI2cTransferRaw(addr, null, null, 2);
                if (rc === 0) {
                    found.push(addr);
                } else if (rc === -2 || rc === -3) {
                    break;
                }
            }
            return found;
        }

        /**
         * Returns a snapshot of fast I2C transaction statistics and timing metrics for this port.
         */
        getStats(): FastI2cStats {
            return {
                hwAvailable: fastI2cHwAvailable,
                freqKhz: this.freqKhz,
                okCount: this.fastI2cOkCount,
                nackCount: this.fastI2cNackCount,
                stretchTimeouts: this.stretchTimeouts,
                lastDurationUs: this.lastDurationUs,
                nativeReadsPerUs: this.nativeReadsPerUs()
            };
        }

        /**
         * Resets the fast I2C success/error counters and last transaction duration to zero.
         */
        resetStats() {
            this.fastI2cOkCount = 0;
            this.fastI2cNackCount = 0;
            this.stretchTimeouts = 0;
            this.lastDurationUs = 0;
        }

        /**
         * Returns compact live GPIO / electrical loopback diagnostic string for this port.
         * Safely tests SCL and SDA drive LOW -> sense without generating a START condition.
         */
        debugPins(): string {
            if (!fastI2cHwAvailable || !fastI2cGpioMM) return "NO_HW";
            if (!this.fastI2cInitialized) return "NO_INIT";
            const bo = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0 ? 1 : 0;
            const bd = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0 ? 1 : 0;
            const pH = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            const dH = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaInOff) & this.sdaMask) !== 0 ? 1 : 0;
            // Safe wire toggle check: drive SCL LOW before pulling SDA LOW so no START is sent
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
            control.waitMicros(20);
            const pL = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) & ~this.sdaMask);
            control.waitMicros(20);
            const dL = (fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaInOff) & this.sdaMask) !== 0 ? 1 : 0;
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, fastI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);
            control.waitMicros(20);
            fastI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            return `b${bd}${bo} p${pH}${pL} d${dH}${dL} s${this.stretchTimeouts}`;
        }
    }

    export const fastI2cSensor1 = new FastI2cSensor(1);
    export const fastI2cSensor2 = new FastI2cSensor(2);
    export const fastI2cSensor3 = new FastI2cSensor(3);
    export const fastI2cSensor4 = new FastI2cSensor(4);
}
