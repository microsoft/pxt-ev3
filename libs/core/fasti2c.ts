/**
 * Direct /dev/mem GPIO bit-banged I2C driver (Standard Mode up to ~100-200 kHz)
 * for LEGO MINDSTORMS EV3 (TI AM1808).
 *
 * Hardware notes:
 * - AM1808 I2C0 is wired to the internal board EEPROM and I2C1 is not routed
 *   to external sensor ports 1-4.
 * - PRU0/PRU1 are owned by kernel d_uart_mod / omapl_pru for UART sensors.
 * - Stock /dev/lms_iic (d_iic.ko + FIQ) bit-bangs input port GPIOs at ~9.6 kHz
 *   with a 2 ms hrtimer polling loop, yielding ~15-30 ms per transaction.
 * - Driving the AM1808 GPIO registers (0x01E26000) directly from userspace
 *   via /dev/mem removes kernel queue/timer overhead and achieves ~100 kHz bus speeds
 *   with sub-millisecond transaction times.
 */

namespace sensors {
    const SYSCFG0_PHYS = 0x01C14000;
    const GPIO_PHYS = 0x01E26000;
    const PAGE_SIZE = 4096;

    // SYSCFG0 offsets
    const KICK0R_OFF = 0x38;
    const KICK1R_OFF = 0x3C;
    const KICK0R_UNLOCK = 0x83E70B13;
    const KICK1R_UNLOCK = 0x95A4F1E0;
    const PINMUX_BASE = 0x120;

    // AM1808 GPIO bank-pair base offsets (bank 2k = bits 0..15, bank 2k+1 = bits 16..31)
    const BANK01_OFF = 0x10;
    const BANK67_OFF = 0x88;
    const BANK8_OFF = 0xB0;

    // Register offsets within a bank-pair block
    const REG_DIR = 0x00;
    const REG_OUT_DATA = 0x04;
    const REG_SET_DATA = 0x08;
    const REG_CLR_DATA = 0x0C;
    const REG_IN_DATA = 0x10;

    // FINALB/FINAL hardware revisions route Port 4 Pin 5 (DIGID0) to GP1_13 (EP2 uses GP0_1)
    const GP1_13_BANK_OFF = 0x10;
    const GP1_13_MASK = (1 << 29);

    interface PinSpec {
        bankOff: number;
        mask: number;
        muxOff: number;
        muxAnd: number;
        muxOr: number;
    }

    interface FastI2cPortPins {
        buf: PinSpec;  // Active-low buffer enable for Pin 5 I2C_CLK driver
        scl: PinSpec;  // Pin 5 I2C_CLK output (routed through buffer when buf=0)
        pin5: PinSpec; // Pin 5 direct GPIO sense (used to detect clock stretching)
        sda: PinSpec;  // Pin 6 direct GPIO open-drain SDA
    }

    function pin(bank: number, num: number, muxReg: number, muxAnd: number, muxOr: number): PinSpec {
        let bankOff = BANK01_OFF;
        if (bank >= 6 && bank <= 7) bankOff = BANK67_OFF;
        else if (bank === 8) bankOff = BANK8_OFF;
        const bit = ((bank & 1) << 4) + num;
        return {
            bankOff: bankOff,
            mask: (1 << bit),
            muxOff: PINMUX_BASE + (muxReg << 2),
            muxAnd: muxAnd,
            muxOr: muxOr
        };
    }

    // Production EV3 (EP2 / V1.00 MP) input port pin routing (matches lms2012 EP2_IicPortPin & d_analog)
    const PORT_PINS: FastI2cPortPins[] = [
        {
            // Port 1: BUF=GP8_11, SCL=GP1_0, PIN5=GP0_2, SDA=GP0_15
            buf: pin(8, 11, 18, 0xF0FFFFFF, 0x08000000),
            scl: pin(1, 0, 4, 0x0FFFFFFF, 0x80000000),
            pin5: pin(0, 2, 1, 0xFF0FFFFF, 0x00800000),
            sda: pin(0, 15, 0, 0xFFFFFFF0, 0x00000008)
        },
        {
            // Port 2: BUF=GP8_14, SCL=GP8_3, PIN5=GP0_14, SDA=GP0_13
            buf: pin(8, 14, 18, 0xFFFF0FFF, 0x00008000),
            scl: pin(8, 3, 3, 0xFF0FFFFF, 0x00400000),
            pin5: pin(0, 14, 0, 0xFFFFFF0F, 0x00000080),
            sda: pin(0, 13, 0, 0xFFFFF0FF, 0x00000800)
        },
        {
            // Port 3: BUF=GP7_9, SCL=GP1_12, PIN5=GP0_12, SDA=GP1_14
            buf: pin(7, 9, 17, 0xFFFFFFF0, 0x00000008),
            scl: pin(1, 12, 2, 0xFFFF0FFF, 0x00004000),
            pin5: pin(0, 12, 0, 0xFFFF0FFF, 0x00008000),
            sda: pin(1, 14, 2, 0xFFFFFF0F, 0x00000040)
        },
        {
            // Port 4: BUF=GP7_10, SCL=GP1_11, PIN5=GP0_1, SDA=GP1_15
            buf: pin(7, 10, 16, 0x0FFFFFFF, 0x80000000),
            scl: pin(1, 11, 2, 0xFFF0FFFF, 0x00040000),
            pin5: pin(0, 1, 1, 0xF0FFFFFF, 0x08000000),
            sda: pin(1, 15, 2, 0xFFFFFFF0, 0x00000008)
        }
    ];

    let hwChecked = false;
    let hwAvailable = false;
    let gpioMM: MMap;
    let syscfg0MM: MMap;

    // Calibrated timing metrics
    let usPerDelayRead = 0.4;
    let baseBitUs = 2.5;
    let sclHighOverheadUs = 1.5;
    let sdaSetOverheadUs = 1.5;
    let maxStretchIters = 4000;

    function initHardware(): boolean {
        if (hwChecked) return hwAvailable;
        hwChecked = true;

        gpioMM = control.mmap("/dev/mem", PAGE_SIZE, GPIO_PHYS);
        syscfg0MM = control.mmap("/dev/mem", PAGE_SIZE, SYSCFG0_PHYS);

        // On simulator, /dev/mem is mocked and GPIO REV register (offset 0) reads 0.
        if (!gpioMM || !syscfg0MM || gpioMM.getNumber(NumberFormat.Int32LE, 0) === 0) {
            hwAvailable = false;
            return false;
        }

        calibrateTiming();
        hwAvailable = true;
        return true;
    }

    function calibrateTiming() {
        // Measure read latency of GPIO REV register (offset 0, read-only, zero side effects)
        const readCount = 1000;
        const t0 = control.micros();
        for (let i = 0; i < readCount; i++) {
            gpioMM.getNumber(NumberFormat.Int32LE, 0);
        }
        const readUs = Math.max(1, control.micros() - t0);
        usPerDelayRead = readUs / readCount;

        // Measure unthrottled bit-bang register overhead using harmless zero-mask writes to SET_DATA/CLR_DATA
        const bitCount = 256;
        const dirOff = BANK01_OFF + REG_DIR;
        const setOff = BANK01_OFF + REG_SET_DATA;
        const clrOff = BANK01_OFF + REG_CLR_DATA;
        const inOff = BANK01_OFF + REG_IN_DATA;
        const t1 = control.micros();
        for (let i = 0; i < bitCount; i++) {
            gpioMM.setNumber(NumberFormat.Int32LE, clrOff, 0);
            gpioMM.getNumber(NumberFormat.Int32LE, dirOff);
            gpioMM.setNumber(NumberFormat.Int32LE, setOff, 0);
            gpioMM.setNumber(NumberFormat.Int32LE, setOff, 0);
            gpioMM.getNumber(NumberFormat.Int32LE, inOff);
            gpioMM.setNumber(NumberFormat.Int32LE, clrOff, 0);
        }
        const baseUs = Math.max(1, control.micros() - t1);
        baseBitUs = baseUs / bitCount;

        // Measure SCL HIGH + LOW register pulse overhead (sclSet + pin5InRead + sclClr)
        const t2 = control.micros();
        for (let i = 0; i < bitCount; i++) {
            gpioMM.setNumber(NumberFormat.Int32LE, setOff, 0);
            gpioMM.getNumber(NumberFormat.Int32LE, inOff);
            gpioMM.setNumber(NumberFormat.Int32LE, clrOff, 0);
        }
        sclHighOverheadUs = Math.max(0.2, control.micros() - t2) / bitCount;

        // Measure actual SDA open-drain setup overhead (getNumber(dir) + setNumber(setOff, 0))
        const t3 = control.micros();
        for (let i = 0; i < bitCount; i++) {
            gpioMM.getNumber(NumberFormat.Int32LE, dirOff);
            gpioMM.setNumber(NumberFormat.Int32LE, setOff, 0);
        }
        sdaSetOverheadUs = Math.max(0.2, control.micros() - t3) / bitCount;

        // Allow up to ~2 ms for slave clock stretching
        maxStretchIters = Math.max(100, Math.round(2000 / Math.max(0.05, usPerDelayRead)));
    }

    function applyPinmux(spec: PinSpec) {
        let v = syscfg0MM.getNumber(NumberFormat.Int32LE, spec.muxOff);
        v = (v & spec.muxAnd) | spec.muxOr;
        syscfg0MM.setNumber(NumberFormat.Int32LE, spec.muxOff, v);
    }

    export interface FastI2cStats {
        hwAvailable: boolean;
        freqKhz: number;
        halfDelayReads: number;
        usPerDelayRead: number;
        baseBitUs: number;
        okCount: number;
        nackCount: number;
        stretchTimeouts: number;
        lastDurationUs: number;
    }

    /**
     * High-speed /dev/mem GPIO bit-banged I2C bus for a single EV3 input port.
     */
    //% fixedInstances
    export class FastI2cBus {
        readonly port: number; // 0-based (0..3)
        private readonly pins: FastI2cPortPins;

        private readonly bufDirOff: number;
        private readonly bufOutOff: number;
        private readonly bufClrOff: number;
        private readonly bufMask: number;

        private readonly sclDirOff: number;
        private readonly sclSetOff: number;
        private readonly sclClrOff: number;
        private readonly sclInOff: number;
        private readonly sclMask: number;

        private readonly pin5DirOff: number;
        private pin5BankOff: number;
        private pin5InOff: number;
        private pin5Mask: number;

        private readonly sdaDirOff: number;
        private readonly sdaClrOff: number;
        private readonly sdaInOff: number;
        private readonly sdaMask: number;

        private initialized = false;
        private freqKhz = 100;
        private halfDelayReads = 4;
        private highDelayReads = 3;
        private lowDelayReads = 1;

        private okCount = 0;
        private nackCount = 0;
        private stretchTimeouts = 0;
        private lastDurationUs = 0;

        private readonly oneByteBuf: Buffer;
        private readonly twoByteBuf: Buffer;
        private readonly cfgBuf: Buffer;
        private readonly emptyBuf: Buffer;

        constructor(port1Based: number) {
            if (port1Based < 1 || port1Based > DAL.NUM_INPUTS) {
                control.panic(120);
            }
            this.port = port1Based - 1;
            this.pins = PORT_PINS[this.port];

            this.bufDirOff = this.pins.buf.bankOff + REG_DIR;
            this.bufOutOff = this.pins.buf.bankOff + REG_OUT_DATA;
            this.bufClrOff = this.pins.buf.bankOff + REG_CLR_DATA;
            this.bufMask = this.pins.buf.mask;

            this.sclDirOff = this.pins.scl.bankOff + REG_DIR;
            this.sclSetOff = this.pins.scl.bankOff + REG_SET_DATA;
            this.sclClrOff = this.pins.scl.bankOff + REG_CLR_DATA;
            this.sclInOff = this.pins.scl.bankOff + REG_IN_DATA;
            this.sclMask = this.pins.scl.mask;

            this.pin5DirOff = this.pins.pin5.bankOff + REG_DIR;
            this.pin5BankOff = this.pins.pin5.bankOff;
            this.pin5InOff = this.pins.pin5.bankOff + REG_IN_DATA;
            this.pin5Mask = this.pins.pin5.mask;

            this.sdaDirOff = this.pins.sda.bankOff + REG_DIR;
            this.sdaClrOff = this.pins.sda.bankOff + REG_CLR_DATA;
            this.sdaInOff = this.pins.sda.bankOff + REG_IN_DATA;
            this.sdaMask = this.pins.sda.mask;

            this.oneByteBuf = control.createBuffer(1);
            this.twoByteBuf = control.createBuffer(2);
            this.cfgBuf = control.createBuffer(44);
            this.emptyBuf = control.createBuffer(0);
            this.syncNativeCfg();
        }

        private syncNativeCfg() {
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 0, this.pins.scl.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 4, this.sclMask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 8, this.pin5BankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 12, this.pin5Mask);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 16, this.pins.sda.bankOff);
            this.cfgBuf.setNumber(NumberFormat.Int32LE, 20, this.sdaMask);
            // Half-period in 0.1 us units (100 kHz -> 50 = 5.0 us, 50 kHz -> 100 = 10.0 us)
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 24, Math.max(10, Math.round(5000 / this.freqKhz)));
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, 0);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 32, 2000);
        }

        /**
         * Claims the port from kernel d_iic, configures AM1808 PINMUX and GPIO direction,
         * and calibrates bit timing.
         */
        init(): boolean {
            if (!initHardware()) return false;
            if (!this.initialized) {
                this.initialized = true;
                // Stop kernel d_iic state machine on this port so it cannot interfere on its 2ms/10s loops.
                sensors.internal.claimFastI2cPort(this.port);
                pause(5); // Wait > 2ms for d_iic Device1TimerInterrupt1 to execute IIC_EXIT -> IIC_IDLE.
                this.configureHardware();
                this.setFrequency(this.freqKhz);
                this.recoverBus();
            } else if (this.needsReconfig()) {
                this.configureHardware();
            }
            return true;
        }

        private needsReconfig(): boolean {
            const bufIsInput = (gpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0;
            // Kernel d_analog InputPortFloat() disables the buffer via SET_DATA (OUT_DATA=1) without changing DIR
            const bufIsDisabled = (gpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0;
            const sclIsInput = (gpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & this.sclMask) !== 0;
            return bufIsInput || bufIsDisabled || sclIsInput;
        }

        private configureHardware() {
            syscfg0MM.setNumber(NumberFormat.UInt32LE, KICK0R_OFF, KICK0R_UNLOCK);
            syscfg0MM.setNumber(NumberFormat.UInt32LE, KICK1R_OFF, KICK1R_UNLOCK);
            applyPinmux(this.pins.buf);
            applyPinmux(this.pins.scl);
            applyPinmux(this.pins.pin5);
            applyPinmux(this.pins.sda);

            // Pin 5 direct sense: input (never drives, only reads Pin 5 state for clock stretching)
            gpioMM.setNumber(NumberFormat.Int32LE, this.pin5DirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.pin5DirOff) | this.pin5Mask);

            // SDA (Pin 6): open-drain idle HIGH (latch=0, dir=input)
            gpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            gpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);

            // SCL (I2C_CLK): output HIGH
            gpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            gpioMM.setNumber(NumberFormat.Int32LE, this.sclDirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & ~this.sclMask);

            // BUF_ENA: active-low output (0 = buffer enabled)
            gpioMM.setNumber(NumberFormat.Int32LE, this.bufClrOff, this.bufMask);
            gpioMM.setNumber(NumberFormat.Int32LE, this.bufDirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & ~this.bufMask);

            // On Port 4, detect FINALB/FINAL hardware where DIGID0 sense is GP1_13 instead of EP2's GP0_1
            if (this.port === 3) {
                gpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
                control.waitMicros(20);
                const ep2Low = (gpioMM.getNumber(NumberFormat.Int32LE, this.pins.pin5.bankOff + REG_IN_DATA) & this.pins.pin5.mask) === 0;
                const finalbLow = (gpioMM.getNumber(NumberFormat.Int32LE, GP1_13_BANK_OFF + REG_IN_DATA) & GP1_13_MASK) === 0;
                gpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
                control.waitMicros(50);
                const ep2High = (gpioMM.getNumber(NumberFormat.Int32LE, this.pins.pin5.bankOff + REG_IN_DATA) & this.pins.pin5.mask) !== 0;
                const finalbHigh = (gpioMM.getNumber(NumberFormat.Int32LE, GP1_13_BANK_OFF + REG_IN_DATA) & GP1_13_MASK) !== 0;
                if (!(ep2Low && ep2High) && finalbLow && finalbHigh) {
                    this.pin5BankOff = GP1_13_BANK_OFF;
                    this.pin5InOff = GP1_13_BANK_OFF + REG_IN_DATA;
                    this.pin5Mask = GP1_13_MASK;
                }
            }
            this.syncNativeCfg();
        }

        /**
         * Sets target I2C clock frequency in kHz (10..400, default 100 kHz).
         */
        setFrequency(freqKhz: number) {
            this.freqKhz = Math.clamp(10, 400, freqKhz | 0);
            this.syncNativeCfg();
            if (!initHardware()) return;
            const halfTargetUs = 500 / this.freqKhz;
            const rUs = Math.max(0.05, usPerDelayRead);
            const minSdaRiseUs = Math.min(halfTargetUs, Math.max(2.0, halfTargetUs * 0.4));
            const fixedAfterSdaUs = Math.min(1.5, usPerDelayRead);
            const targetLowDelayUs = Math.max(minSdaRiseUs, halfTargetUs - sdaSetOverheadUs) - fixedAfterSdaUs;
            this.highDelayReads = Math.max(1, Math.round(Math.max(0, halfTargetUs - sclHighOverheadUs) / rUs));
            this.lowDelayReads = Math.max(1, Math.round(Math.max(0, targetLowDelayUs) / rUs));
            this.halfDelayReads = this.highDelayReads;
        }

        private delayReads(count: number) {
            let n = count;
            while (n-- > 0) {
                gpioMM.getNumber(NumberFormat.Int32LE, 0);
            }
        }

        private sclLow() {
            gpioMM.setNumber(NumberFormat.Int32LE, this.sclClrOff, this.sclMask);
        }

        private sclHigh(): boolean {
            gpioMM.setNumber(NumberFormat.Int32LE, this.sclSetOff, this.sclMask);
            // Wait for Pin 5 to go HIGH (handles slave clock stretching and SCL rise time)
            if ((gpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0) {
                return true;
            }
            let guard = maxStretchIters;
            while (guard-- > 0) {
                if ((gpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0) {
                    return true;
                }
            }
            this.stretchTimeouts++;
            return false;
        }

        private sdaLow() {
            gpioMM.setNumber(NumberFormat.Int32LE, this.sdaClrOff, this.sdaMask);
            gpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) & ~this.sdaMask);
        }

        private sdaHigh() {
            gpioMM.setNumber(NumberFormat.Int32LE, this.sdaDirOff, gpioMM.getNumber(NumberFormat.Int32LE, this.sdaDirOff) | this.sdaMask);
        }

        private sdaRead(): boolean {
            return (gpioMM.getNumber(NumberFormat.Int32LE, this.sdaInOff) & this.sdaMask) !== 0;
        }

        private sendStart(): boolean {
            this.sdaHigh();
            this.delayReads(this.lowDelayReads);
            if (!this.sclHigh()) return false;
            this.delayReads(this.highDelayReads);
            this.sdaLow();
            this.delayReads(this.highDelayReads);
            this.sclLow();
            return true;
        }

        private sendStop() {
            this.sdaLow();
            this.delayReads(this.lowDelayReads);
            this.sclHigh();
            this.delayReads(this.highDelayReads);
            this.sdaHigh();
            this.delayReads(this.highDelayReads);
        }

        private recoverBus() {
            this.sdaHigh();
            if (!this.sdaRead()) {
                for (let i = 0; i < 9; i++) {
                    this.sclLow();
                    this.delayReads(this.lowDelayReads);
                    if (!this.sclHigh()) break;
                    this.delayReads(this.highDelayReads);
                    if (this.sdaRead()) break;
                }
                this.sclLow();
                this.delayReads(this.lowDelayReads);
                this.sendStop();
            } else {
                this.sclHigh();
            }
        }

        private writeByte(byteVal: number): boolean {
            const mm = gpioMM;
            const sdaDir = this.sdaDirOff;
            const sdaClr = this.sdaClrOff;
            const sdaIn = this.sdaInOff;
            const sdaM = this.sdaMask;
            const sclSet = this.sclSetOff;
            const sclClr = this.sclClrOff;
            const sclM = this.sclMask;
            const pin5In = this.pin5InOff;
            const pin5M = this.pin5Mask;
            const loN = this.lowDelayReads;
            const hiN = this.highDelayReads;

            let mask = 0x80;
            while (mask > 0) {
                if ((byteVal & mask) !== 0) {
                    mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
                } else {
                    mm.setNumber(NumberFormat.Int32LE, sdaClr, sdaM);
                    mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) & ~sdaM);
                }
                let n = loN;
                while (n-- > 0) {
                    mm.getNumber(NumberFormat.Int32LE, 0);
                }
                mm.setNumber(NumberFormat.Int32LE, sclSet, sclM);
                if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) === 0) {
                    let guard = maxStretchIters;
                    while (guard-- > 0) {
                        if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) !== 0) break;
                    }
                    if (guard < 0) {
                        this.stretchTimeouts++;
                        return false;
                    }
                }
                n = hiN;
                while (n-- > 0) {
                    mm.getNumber(NumberFormat.Int32LE, 0);
                }
                mm.setNumber(NumberFormat.Int32LE, sclClr, sclM);
                mask >>= 1;
            }
            // Read ACK (9th clock)
            mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
            let n = loN;
            while (n-- > 0) {
                mm.getNumber(NumberFormat.Int32LE, 0);
            }
            mm.setNumber(NumberFormat.Int32LE, sclSet, sclM);
            if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) === 0) {
                let guard = maxStretchIters;
                while (guard-- > 0) {
                    if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) !== 0) break;
                }
                if (guard < 0) {
                    this.stretchTimeouts++;
                    return false;
                }
            }
            n = hiN;
            while (n-- > 0) {
                mm.getNumber(NumberFormat.Int32LE, 0);
            }
            const ack = (mm.getNumber(NumberFormat.Int32LE, sdaIn) & sdaM) === 0;
            mm.setNumber(NumberFormat.Int32LE, sclClr, sclM);
            return ack;
        }

        private readByte(sendAck: boolean): number {
            const mm = gpioMM;
            const sdaDir = this.sdaDirOff;
            const sdaClr = this.sdaClrOff;
            const sdaIn = this.sdaInOff;
            const sdaM = this.sdaMask;
            const sclSet = this.sclSetOff;
            const sclClr = this.sclClrOff;
            const sclM = this.sclMask;
            const pin5In = this.pin5InOff;
            const pin5M = this.pin5Mask;
            const loN = this.lowDelayReads;
            const hiN = this.highDelayReads;

            mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
            let val = 0;
            for (let bit = 0; bit < 8; bit++) {
                let n = loN;
                while (n-- > 0) {
                    mm.getNumber(NumberFormat.Int32LE, 0);
                }
                mm.setNumber(NumberFormat.Int32LE, sclSet, sclM);
                if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) === 0) {
                    let guard = maxStretchIters;
                    while (guard-- > 0) {
                        if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) !== 0) break;
                    }
                    if (guard < 0) {
                        this.stretchTimeouts++;
                        return -1;
                    }
                }
                n = hiN;
                while (n-- > 0) {
                    mm.getNumber(NumberFormat.Int32LE, 0);
                }
                val = (val << 1) | ((mm.getNumber(NumberFormat.Int32LE, sdaIn) & sdaM) !== 0 ? 1 : 0);
                mm.setNumber(NumberFormat.Int32LE, sclClr, sclM);
            }
            // Send master ACK (0) or NACK (1)
            if (sendAck) {
                mm.setNumber(NumberFormat.Int32LE, sdaClr, sdaM);
                mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) & ~sdaM);
            } else {
                mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
            }
            let n = loN;
            while (n-- > 0) {
                mm.getNumber(NumberFormat.Int32LE, 0);
            }
            mm.setNumber(NumberFormat.Int32LE, sclSet, sclM);
            if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) === 0) {
                let guard = maxStretchIters;
                while (guard-- > 0) {
                    if ((mm.getNumber(NumberFormat.Int32LE, pin5In) & pin5M) !== 0) break;
                }
                if (guard < 0) {
                    this.stretchTimeouts++;
                    mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
                    return -1;
                }
            }
            n = hiN;
            while (n-- > 0) {
                mm.getNumber(NumberFormat.Int32LE, 0);
            }
            mm.setNumber(NumberFormat.Int32LE, sclClr, sclM);
            mm.setNumber(NumberFormat.Int32LE, sdaDir, mm.getNumber(NumberFormat.Int32LE, sdaDir) | sdaM);
            return val;
        }

        private transferRaw(addr7: number, writeBuf: Buffer, readBuf: Buffer, flags: number): number {
            if (!this.init()) return -1;

            const tStart = control.micros();
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 28, flags);
            this.cfgBuf.setNumber(NumberFormat.UInt32LE, 36, addr7 & 0x7F);
            const rc = gpioMM.fastI2cTransfer(
                this.cfgBuf,
                writeBuf ? writeBuf : this.emptyBuf,
                readBuf ? readBuf : this.emptyBuf
            );
            this.lastDurationUs = control.micros() - tStart;
            if (rc === 0) {
                this.okCount++;
            } else {
                this.nackCount++;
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
            return this.transferRaw(addr7, writeBuf, readBuf, 0) === 0;
        }

        /**
         * Performs an I2C write ending in STOP, waits stopGapUs microseconds natively, then performs a separate read.
         * Returns 0 on success, -2 bus stuck low, -3 SCL timeout, -4 write NACK, -5 read NACK.
         */
        transferStopRead(addr7: number, writeBuf: Buffer, readBuf: Buffer, stopGapUs: number = 60): number {
            const gap = Math.clamp(0, 5000, stopGapUs | 0);
            return this.transferRaw(addr7, writeBuf, readBuf, 1 | (gap << 8));
        }

        /**
         * Returns calibrated native C++ GPIO reads per microsecond.
         */
        nativeReadsPerUs(): number {
            return this.cfgBuf.getNumber(NumberFormat.UInt32LE, 40) / 16;
        }

        writeBuffer(addr7: number, buf: Buffer): boolean {
            return this.transaction(addr7, buf, null);
        }

        readBuffer(addr7: number, len: number): Buffer {
            const out = control.createBuffer(Math.max(0, len | 0));
            if (len <= 0) return out;
            if (!this.transaction(addr7, null, out)) {
                out.fill(0);
            }
            return out;
        }

        writeRegister(addr7: number, reg: number, value: number): boolean {
            this.twoByteBuf[0] = reg & 0xFF;
            this.twoByteBuf[1] = value & 0xFF;
            return this.transaction(addr7, this.twoByteBuf, null);
        }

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
            if (!this.init()) return found;
            for (let addr = 0x01; addr <= 0x77; addr++) {
                const rc = this.transferRaw(addr, null, null, 2);
                if (rc === 0) {
                    found.push(addr);
                } else if (rc === -2 || rc === -3) {
                    break;
                }
            }
            return found;
        }

        getStats(): FastI2cStats {
            return {
                hwAvailable: hwAvailable,
                freqKhz: this.freqKhz,
                halfDelayReads: this.halfDelayReads,
                usPerDelayRead: usPerDelayRead,
                baseBitUs: baseBitUs,
                okCount: this.okCount,
                nackCount: this.nackCount,
                stretchTimeouts: this.stretchTimeouts,
                lastDurationUs: this.lastDurationUs
            };
        }

        resetStats() {
            this.okCount = 0;
            this.nackCount = 0;
            this.stretchTimeouts = 0;
            this.lastDurationUs = 0;
        }

        /**
         * Returns compact live GPIO / electrical loopback diagnostic string for this port.
         * Safely tests SCL and SDA drive LOW -> sense without generating a START condition.
         */
        debugPins(): string {
            if (!hwAvailable || !gpioMM) return "NO_HW";
            if (!this.initialized) return "NO_INIT";
            const bo = (gpioMM.getNumber(NumberFormat.Int32LE, this.bufOutOff) & this.bufMask) !== 0 ? 1 : 0;
            const bd = (gpioMM.getNumber(NumberFormat.Int32LE, this.bufDirOff) & this.bufMask) !== 0 ? 1 : 0;
            const pH = (gpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            const dH = this.sdaRead() ? 1 : 0;
            // Safe wire toggle check: drive SCL LOW before pulling SDA LOW so no START is sent
            this.sclLow();
            control.waitMicros(20);
            const pL = (gpioMM.getNumber(NumberFormat.Int32LE, this.pin5InOff) & this.pin5Mask) !== 0 ? 1 : 0;
            this.sdaLow();
            control.waitMicros(20);
            const dL = this.sdaRead() ? 1 : 0;
            this.sdaHigh();
            control.waitMicros(20);
            this.sclHigh();
            return `b${bd}${bo} p${pH}${pL} d${dH}${dL} h${this.highDelayReads} s${this.stretchTimeouts}`;
        }
    }

    export const fastI2c1 = new FastI2cBus(1);
    export const fastI2c2 = new FastI2cBus(2);
    export const fastI2c3 = new FastI2cBus(3);
    export const fastI2c4 = new FastI2cBus(4);

    const FAST_BUSES = [fastI2c1, fastI2c2, fastI2c3, fastI2c4];

    /**
     * Gets the FastI2cBus instance for port 1..4 (1-based).
     */
    export function fastI2c(port: number): FastI2cBus {
        if (port >= 1 && port <= DAL.NUM_INPUTS) {
            return FAST_BUSES[port - 1];
        }
        control.panic(120);
        return null;
    }
}
