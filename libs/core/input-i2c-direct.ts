namespace sensors.internal {

    /**
     * Direct userspace /dev/mem GPIO I2C (TI AM1808, native C++ transfer via sensors::__directI2cTransfer)
    */
    const DIRECT_I2C_SYSCFG0_PHYS = 0x01C14000;
    const DIRECT_I2C_GPIO_PHYS = 0x01E26000;
    const DIRECT_I2C_PAGE_SIZE = 4096;

    const DIRECT_I2C_KICK0R_OFF = 0x38;
    const DIRECT_I2C_KICK1R_OFF = 0x3C;
    const DIRECT_I2C_KICK0R_UNLOCK = 0x83E70B13;
    const DIRECT_I2C_KICK1R_UNLOCK = 0x95A4F1E0;
    const DIRECT_I2C_PINMUX_BASE = 0x120;

    // AM1808 GPIO bank-pair base offsets (bank 2k = bits 0..15, bank 2k+1 = bits 16..31)
    const DIRECT_I2C_BANK01_OFF = 0x10;
    const DIRECT_I2C_BANK67_OFF = 0x88;
    const DIRECT_I2C_BANK8_OFF = 0xB0;

    const DIRECT_I2C_REG_DIR = 0x00;
    const DIRECT_I2C_REG_OUT_DATA = 0x04;
    const DIRECT_I2C_REG_SET_DATA = 0x08;
    const DIRECT_I2C_REG_CLR_DATA = 0x0C;
    const DIRECT_I2C_REG_IN_DATA = 0x10;

    // FINALB/FINAL hardware revisions route Port 4 Pin 5 (DIGID0) to GP1_13 (EP2 uses GP0_1)
    const DIRECT_I2C_GP1_13_BANK_OFF = 0x10;
    const DIRECT_I2C_GP1_13_MASK = (1 << 29);

    interface DirectI2cPinSpec {
        bankOff: number;
        mask: number;
        muxOff: number;
        muxAnd: number;
        muxOr: number;
    }

    interface DirectI2cPortPins {
        buf: DirectI2cPinSpec;  // Active-low buffer enable for Pin 5 I2C_CLK driver
        scl: DirectI2cPinSpec;  // Pin 5 I2C_CLK output (routed through buffer when buf=0)
        pin5: DirectI2cPinSpec; // Pin 5 direct GPIO sense (clock stretching)
        sda: DirectI2cPinSpec;  // Pin 6 direct GPIO open-drain SDA
    }

    /**
     * Diagnostic counters and timing metrics for a DirectI2cSensor instance.
     */
    export interface DirectI2cStats {
        hwAvailable: boolean;
        freqKhz: number;
        okCount: number;
        nackCount: number;
        stretchTimeouts: number;
        lastDurationUs: number;
        nativeReadsPerUs: number;
    }

    let directI2cHwChecked = false;
    let directI2cHwAvailable = false;
    let directI2cGpioMM: MMap;
    let directI2cSyscfg0MM: MMap;

    /**
     * Builds an AM1808 GPIO bank/bit and SYSCFG0 PINMUX descriptor for a single SoC pin.
     */
    function directI2cPin(bank: number, num: number, muxReg: number, muxAnd: number, muxOr: number): DirectI2cPinSpec {
        let bankOff = DIRECT_I2C_BANK01_OFF;
        if (bank >= 6 && bank <= 7) bankOff = DIRECT_I2C_BANK67_OFF;
        else if (bank === 8) bankOff = DIRECT_I2C_BANK8_OFF;
        const bit = ((bank & 1) << 4) + num;
        return {
            bankOff: bankOff,
            mask: (1 << bit),
            muxOff: DIRECT_I2C_PINMUX_BASE + (muxReg << 2),
            muxAnd: muxAnd,
            muxOr: muxOr
        };
    }

    // Production EV3 (EP2 / V1.00 MP) input port pin routing (matches lms2012 EP2_IicPortPin & d_analog)
    const DIRECT_I2C_PORT_PINS: DirectI2cPortPins[] = [
        {
            // Port 1: BUF=GP8_11, SCL=GP1_0, PIN5=GP0_2, SDA=GP0_15
            buf: directI2cPin(8, 11, 18, 0xF0FFFFFF, 0x08000000),
            scl: directI2cPin(1, 0, 4, 0x0FFFFFFF, 0x80000000),
            pin5: directI2cPin(0, 2, 1, 0xFF0FFFFF, 0x00800000),
            sda: directI2cPin(0, 15, 0, 0xFFFFFFF0, 0x00000008)
        },
        {
            // Port 2: BUF=GP8_14, SCL=GP8_3, PIN5=GP0_14, SDA=GP0_13
            buf: directI2cPin(8, 14, 18, 0xFFFF0FFF, 0x00008000),
            scl: directI2cPin(8, 3, 3, 0xFF0FFFFF, 0x00400000),
            pin5: directI2cPin(0, 14, 0, 0xFFFFFF0F, 0x00000080),
            sda: directI2cPin(0, 13, 0, 0xFFFFF0FF, 0x00000800)
        },
        {
            // Port 3: BUF=GP7_9, SCL=GP1_12, PIN5=GP0_12, SDA=GP1_14
            buf: directI2cPin(7, 9, 17, 0xFFFFFFF0, 0x00000008),
            scl: directI2cPin(1, 12, 2, 0xFFFF0FFF, 0x00004000),
            pin5: directI2cPin(0, 12, 0, 0xFFFF0FFF, 0x00008000),
            sda: directI2cPin(1, 14, 2, 0xFFFFFF0F, 0x00000040)
        },
        {
            // Port 4: BUF=GP7_10, SCL=GP1_11, PIN5=GP0_1, SDA=GP1_15
            buf: directI2cPin(7, 10, 16, 0x0FFFFFFF, 0x80000000),
            scl: directI2cPin(1, 11, 2, 0xFFF0FFFF, 0x00040000),
            pin5: directI2cPin(0, 1, 1, 0xF0FFFFFF, 0x08000000),
            sda: directI2cPin(1, 15, 2, 0xFFFFFFF0, 0x00000008)
        }
    ];

    /**
     * Claims an input port for userspace /dev/mem direct I2C and tells kernel d_iic to idle on that port.
     */
    export function claimDirectI2cPort(port: number) {
        if (port < 0 || port >= DAL.NUM_INPUTS) return;
        detachDirectI2cPort(port);
        const devcon = getDevcon();
        const inConn = getAnalogMM().slice(AnalogOff.InConn, DAL.NUM_INPUTS);
        for (let p = 0; p < DAL.NUM_INPUTS; p++) {
            if (isDirectI2cPortClaimed(p)) {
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
    function initDirectI2cHardware(): boolean {
        if (directI2cHwChecked) return directI2cHwAvailable;
        directI2cHwChecked = true;

        directI2cGpioMM = control.mmap("/dev/mem", DIRECT_I2C_PAGE_SIZE, DIRECT_I2C_GPIO_PHYS);
        directI2cSyscfg0MM = control.mmap("/dev/mem", DIRECT_I2C_PAGE_SIZE, DIRECT_I2C_SYSCFG0_PHYS);

        // On simulator, /dev/mem is mocked and GPIO REV register (offset 0) reads 0.
        if (!directI2cGpioMM || !directI2cSyscfg0MM || directI2cGpioMM.getNumber(NumberFormat.Int32LE, 0) === 0) {
            directI2cHwAvailable = false;
            return false;
        }

        directI2cHwAvailable = true;
        return true;
    }

    /**
     * Updates a single SYSCFG0 PINMUX register field to route the specified pin to GPIO mode.
     */
    function applyDirectI2cPinmux(spec: DirectI2cPinSpec) {
        let v = directI2cSyscfg0MM.getNumber(NumberFormat.Int32LE, spec.muxOff);
        v = (v & spec.muxAnd) | spec.muxOr;
        directI2cSyscfg0MM.setNumber(NumberFormat.Int32LE, spec.muxOff, v);
    }

    /**
     * Direct /dev/mem GPIO bit-banged I2C sensor base class for a single EV3 input port.
     */
    export class DirectI2cSensor extends Sensor {

        private readonly directI2cPins: DirectI2cPortPins;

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

        private directI2cInitialized = false;
        private freqKhz = 100;

        private directI2cOkCount = 0;
        private directI2cNackCount = 0;
        private stretchTimeouts = 0;
        private lastDurationUs = 0;

        private readonly oneByteBuf: Buffer;
        private readonly twoByteBuf: Buffer;
        private readonly cfgBuf: Buffer;
        private readonly emptyBuf: Buffer;

        constructor(port: number) {
            super(port);
            this.directI2cPins = DIRECT_I2C_PORT_PINS[this._port];

            this.bufDirOff = this.directI2cPins.buf.bankOff + DIRECT_I2C_REG_DIR;
            this.bufOutOff = this.directI2cPins.buf.bankOff + DIRECT_I2C_REG_OUT_DATA;
            this.bufClrOff = this.directI2cPins.buf.bankOff + DIRECT_I2C_REG_CLR_DATA;
            this.bufMask = this.directI2cPins.buf.mask;

            this.sclDirOff = this.directI2cPins.scl.bankOff + DIRECT_I2C_REG_DIR;
            this.sclSetOff = this.directI2cPins.scl.bankOff + DIRECT_I2C_REG_SET_DATA;
            this.sclClrOff = this.directI2cPins.scl.bankOff + DIRECT_I2C_REG_CLR_DATA;
            this.sclMask = this.directI2cPins.scl.mask;

            this.pin5DirOff = this.directI2cPins.pin5.bankOff + DIRECT_I2C_REG_DIR;
            this.pin5BankOff = this.directI2cPins.pin5.bankOff;
            this.pin5InOff = this.directI2cPins.pin5.bankOff + DIRECT_I2C_REG_IN_DATA;
            this.pin5Mask = this.directI2cPins.pin5.mask;

            this.sdaDirOff = this.directI2cPins.sda.bankOff + DIRECT_I2C_REG_DIR;
            this.sdaClrOff = this.directI2cPins.sda.bankOff + DIRECT_I2C_REG_CLR_DATA;
            this.sdaInOff = this.directI2cPins.sda.bankOff + DIRECT_I2C_REG_IN_DATA;
            this.sdaMask = this.directI2cPins.sda.mask;

            this.oneByteBuf = control.createBuffer(1);
            this.twoByteBuf = control.createBuffer(2);
            this.cfgBuf = control.createBuffer(44);
            this.emptyBuf = control.createBuffer(0);
            this.syncDirectI2cCfg();
        }

        _deviceType() {
            return DAL.DEVICE_TYPE_IIC_UNKNOWN;
        }

        _activated() {
            // DirectI2cSensor drives the port via /dev/mem; keep kernel d_iic inactive
        }

        _i2cId(): string {
            // Never match kernel d_iic device IDs so detectDevices() leaves this sensor alone
            return "__direct_i2c__";
        }

        isActive(): boolean {
            return this.directI2cInitialized || isDirectI2cPortClaimed(this._port);
        }

        private syncDirectI2cCfg() {
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 0, this.directI2cPins.scl.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 4, this.sclMask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 8, this.pin5BankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 12, this.pin5Mask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 16, this.directI2cPins.sda.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 20, this.sdaMask);
            // Half-period in 0.1 us units (100 kHz -> 50 = 5.0 us, 50 kHz -> 100 = 10.0 us)
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 24, Math.max(10, Math.round(5000 / this.freqKhz)));
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, 0);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 32, 2000);
        }

        /**
         * Claims the port from kernel d_iic and configures AM1808 PINMUX and GPIO direction.
         */
        directI2cInit(): boolean {
            if (!initDirectI2cHardware()) return false;
            if (!this.directI2cInitialized) {
                this.directI2cInitialized = true;
                // Stop kernel d_iic state machine on this port so it cannot interfere on its 2ms/10s loops.
                claimDirectI2cPort(this._port);
                pause(5); // Wait > 2ms for d_iic Device1TimerInterrupt1 to execute IIC_EXIT -> IIC_IDLE.
                this.configureDirectI2cHardware();
            } else if (this.needsDirectI2cReconfig()) {
                this.configureDirectI2cHardware();
            }
            return true;
        }

        private needsDirectI2cReconfig(): boolean {
            const bufIsInput = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0;
            // Kernel d_analog InputPortFloat() disables the buffer via SET_DATA (OUT_DATA=1) without changing DIR
            const bufIsDisabled = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0;
            const sclIsInput = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & this.sclMask) !== 0;
            return bufIsInput || bufIsDisabled || sclIsInput;
        }

        private configureDirectI2cHardware() {
            directI2cSyscfg0MM.setNumber(NumberFormat.UInt32LE, DIRECT_I2C_KICK0R_OFF, DIRECT_I2C_KICK0R_UNLOCK);
            directI2cSyscfg0MM.setNumber(NumberFormat.UInt32LE, DIRECT_I2C_KICK1R_OFF, DIRECT_I2C_KICK1R_UNLOCK);
            applyDirectI2cPinmux(this.directI2cPins.buf);
            applyDirectI2cPinmux(this.directI2cPins.scl);
            applyDirectI2cPinmux(this.directI2cPins.pin5);
            applyDirectI2cPinmux(this.directI2cPins.sda);

            // Pin 5 direct sense: input (never drives, only reads Pin 5 state for clock stretching)
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.pin5DirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5DirOff) | this.pin5Mask);

            // SDA (Pin 6): open-drain idle HIGH (latch=0, dir=input)
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);

            // SCL (I2C_CLK): output HIGH
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclDirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & ~this.sclMask);

            // BUF_ENA: active-low output (0 = buffer enabled)
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.bufClrOff, this.bufMask);
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.bufDirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & ~this.bufMask);

            // On Port 4, detect FINALB/FINAL hardware where DIGID0 sense is GP1_13 instead of EP2's GP0_1
            if (this._port === 3) {
                directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
                control.waitMicros(20);
                const ep2Low = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.directI2cPins.pin5.bankOff + DIRECT_I2C_REG_IN_DATA) & this.directI2cPins.pin5.mask) === 0;
                const finalbLow = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, DIRECT_I2C_GP1_13_BANK_OFF + DIRECT_I2C_REG_IN_DATA) & DIRECT_I2C_GP1_13_MASK) === 0;
                directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
                control.waitMicros(50);
                const ep2High = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.directI2cPins.pin5.bankOff + DIRECT_I2C_REG_IN_DATA) & this.directI2cPins.pin5.mask) !== 0;
                const finalbHigh = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, DIRECT_I2C_GP1_13_BANK_OFF + DIRECT_I2C_REG_IN_DATA) & DIRECT_I2C_GP1_13_MASK) !== 0;
                if (!(ep2Low && ep2High) && finalbLow && finalbHigh) {
                    this.pin5BankOff = DIRECT_I2C_GP1_13_BANK_OFF;
                    this.pin5InOff = DIRECT_I2C_GP1_13_BANK_OFF + DIRECT_I2C_REG_IN_DATA;
                    this.pin5Mask = DIRECT_I2C_GP1_13_MASK;
                }
            }
            this.syncDirectI2cCfg();
        }

        /**
         * Sets target I2C clock frequency in kHz (10..400, default 100 kHz).
         */
        setFrequency(freqKhz: number) {
            this.freqKhz = Math.clamp(10, 400, freqKhz | 0);
            this.syncDirectI2cCfg();
        }

        private directI2cTransferRaw(addr7: number, writeBuf: Buffer, readBuf: Buffer, flags: number): number {
            if (!this.directI2cInit()) return -1;

            const tStart = control.micros();
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, flags);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 36, addr7 & 0x7F);
            const rc = sensors.__directI2cTransfer(
                directI2cGpioMM,
                this.cfgBuf,
                writeBuf ? writeBuf : this.emptyBuf,
                readBuf ? readBuf : this.emptyBuf
            );
            this.lastDurationUs = control.micros() - tStart;
            if (rc === 0) {
                this.directI2cOkCount++;
            } else {
                this.directI2cNackCount++;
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
            return this.directI2cTransferRaw(addr7, writeBuf, readBuf, 0) === 0;
        }

        /**
         * Performs an I2C write ending in STOP, waits stopGapUs microseconds natively, then performs a separate read.
         * Returns 0 on success, -2 bus stuck low, -3 SCL timeout, -4 write NACK, -5 read NACK.
         */
        transferStopRead(addr7: number, writeBuf: Buffer, readBuf: Buffer, stopGapUs: number = 60): number {
            const gap = Math.clamp(0, 5000, stopGapUs | 0);
            return this.directI2cTransferRaw(addr7, writeBuf, readBuf, 1 | (gap << 8));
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
            if (!this.directI2cInit()) return found;
            for (let addr = 0x01; addr <= 0x77; addr++) {
                const rc = this.directI2cTransferRaw(addr, null, null, 2);
                if (rc === 0) {
                    found.push(addr);
                } else if (rc === -2 || rc === -3) {
                    break;
                }
            }
            return found;
        }

        /**
         * Returns a snapshot of direct I2C transaction statistics and timing metrics for this port.
         */
        getStats(): DirectI2cStats {
            return {
                hwAvailable: directI2cHwAvailable,
                freqKhz: this.freqKhz,
                okCount: this.directI2cOkCount,
                nackCount: this.directI2cNackCount,
                stretchTimeouts: this.stretchTimeouts,
                lastDurationUs: this.lastDurationUs,
                nativeReadsPerUs: this.nativeReadsPerUs()
            };
        }

        /**
         * Resets the direct I2C success/error counters and last transaction duration to zero.
         */
        resetStats() {
            this.directI2cOkCount = 0;
            this.directI2cNackCount = 0;
            this.stretchTimeouts = 0;
            this.lastDurationUs = 0;
        }

        /**
         * Returns compact live GPIO / electrical loopback diagnostic string for this port.
         * Safely tests SCL and SDA drive LOW -> sense without generating a START condition.
         */
        debugPins(): string {
            if (!directI2cHwAvailable || !directI2cGpioMM) return "NO_HW";
            if (!this.directI2cInitialized) return "NO_INIT";
            const bo = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0 ? 1 : 0;
            const bd = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0 ? 1 : 0;
            const pH = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            const dH = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaInOff) & this.sdaMask) !== 0 ? 1 : 0;
            // Safe wire toggle check: drive SCL LOW before pulling SDA LOW so no START is sent
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
            control.waitMicros(20);
            const pL = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) & ~this.sdaMask);
            control.waitMicros(20);
            const dL = (directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaInOff) & this.sdaMask) !== 0 ? 1 : 0;
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, directI2cGpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);
            control.waitMicros(20);
            directI2cGpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            return `b${bd}${bo} p${pH}${pL} d${dH}${dL} s${this.stretchTimeouts}`;
        }
    }

    export const directI2cSensor1 = new DirectI2cSensor(1);
    export const directI2cSensor2 = new DirectI2cSensor(2);
    export const directI2cSensor3 = new DirectI2cSensor(3);
    export const directI2cSensor4 = new DirectI2cSensor(4);
}
