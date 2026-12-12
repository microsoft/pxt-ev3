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
    const REG_SET_DATA = 0x08;
    const REG_CLR_DATA = 0x0C;
    const REG_IN_DATA = 0x10;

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
        private readonly bufClrOff: number;
        private readonly bufMask: number;

        private readonly sclDirOff: number;
        private readonly sclSetOff: number;
        private readonly sclClrOff: number;
        private readonly sclMask: number;

        private readonly pin5DirOff: number;
        private readonly pin5InOff: number;
        private readonly pin5Mask: number;

        private readonly sdaDirOff: number;
        private readonly sdaClrOff: number;
        private readonly sdaInOff: number;
        private readonly sdaMask: number;

        private initialized = false;
        private freqKhz = 100;
        private halfDelayReads = 4;

        private okCount = 0;
        private nackCount = 0;
        private stretchTimeouts = 0;
        private lastDurationUs = 0;

        private readonly oneByteBuf: Buffer;
        private readonly twoByteBuf: Buffer;

        constructor(port1Based: number) {
            if (port1Based < 1 || port1Based > DAL.NUM_INPUTS) {
                control.panic(120);
            }
            this.port = port1Based - 1;
            this.pins = PORT_PINS[this.port];

            this.bufDirOff = this.pins.buf.bankOff + REG_DIR;
            this.bufClrOff = this.pins.buf.bankOff + REG_CLR_DATA;
            this.bufMask = this.pins.buf.mask;

            this.sclDirOff = this.pins.scl.bankOff + REG_DIR;
            this.sclSetOff = this.pins.scl.bankOff + REG_SET_DATA;
            this.sclClrOff = this.pins.scl.bankOff + REG_CLR_DATA;
            this.sclMask = this.pins.scl.mask;

            this.pin5DirOff = this.pins.pin5.bankOff + REG_DIR;
            this.pin5InOff = this.pins.pin5.bankOff + REG_IN_DATA;
            this.pin5Mask = this.pins.pin5.mask;

            this.sdaDirOff = this.pins.sda.bankOff + REG_DIR;
            this.sdaClrOff = this.pins.sda.bankOff + REG_CLR_DATA;
            this.sdaInOff = this.pins.sda.bankOff + REG_IN_DATA;
            this.sdaMask = this.pins.sda.mask;

            this.oneByteBuf = control.createBuffer(1);
            this.twoByteBuf = control.createBuffer(2);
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
            const sclIsInput = (gpioMM.getNumber(NumberFormat.Int32LE, this.sclDirOff) & this.sclMask) !== 0;
            return bufIsInput || sclIsInput;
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
        }

        /**
         * Sets target I2C clock frequency in kHz (10..200, default 100 kHz).
         */
        setFrequency(freqKhz: number) {
            this.freqKhz = Math.clamp(10, 200, freqKhz | 0);
            if (!initHardware()) return;
            const targetBitUs = 1000 / this.freqKhz;
            const extraUs = Math.max(0, targetBitUs - baseBitUs);
            this.halfDelayReads = Math.max(0, Math.round(extraUs / (2 * usPerDelayRead)));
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
            this.delayReads(this.halfDelayReads);
            if (!this.sclHigh()) return false;
            this.delayReads(this.halfDelayReads);
            this.sdaLow();
            this.delayReads(this.halfDelayReads);
            this.sclLow();
            return true;
        }

        private sendStop() {
            this.sdaLow();
            this.delayReads(this.halfDelayReads);
            this.sclHigh();
            this.delayReads(this.halfDelayReads);
            this.sdaHigh();
            this.delayReads(this.halfDelayReads);
        }

        private recoverBus() {
            this.sdaHigh();
            if (!this.sdaRead()) {
                for (let i = 0; i < 9; i++) {
                    this.sclLow();
                    this.delayReads(this.halfDelayReads);
                    if (!this.sclHigh()) break;
                    this.delayReads(this.halfDelayReads);
                    if (this.sdaRead()) break;
                }
                this.sclLow();
                this.delayReads(this.halfDelayReads);
                this.sendStop();
            } else {
                this.sclHigh();
            }
        }

        private writeByte(byteVal: number): boolean {
            let mask = 0x80;
            while (mask > 0) {
                if ((byteVal & mask) !== 0) {
                    this.sdaHigh();
                } else {
                    this.sdaLow();
                }
                this.delayReads(this.halfDelayReads);
                if (!this.sclHigh()) return false;
                this.delayReads(this.halfDelayReads);
                this.sclLow();
                mask >>= 1;
            }
            // Read ACK (9th clock)
            this.sdaHigh();
            this.delayReads(this.halfDelayReads);
            if (!this.sclHigh()) return false;
            this.delayReads(this.halfDelayReads);
            const ack = !this.sdaRead();
            this.sclLow();
            return ack;
        }

        private readByte(sendAck: boolean): number {
            this.sdaHigh();
            let val = 0;
            for (let bit = 0; bit < 8; bit++) {
                this.delayReads(this.halfDelayReads);
                if (!this.sclHigh()) return -1;
                this.delayReads(this.halfDelayReads);
                val = (val << 1) | (this.sdaRead() ? 1 : 0);
                this.sclLow();
            }
            // Send master ACK (0) or NACK (1)
            if (sendAck) {
                this.sdaLow();
            } else {
                this.sdaHigh();
            }
            this.delayReads(this.halfDelayReads);
            if (!this.sclHigh()) {
                this.sdaHigh();
                return -1;
            }
            this.delayReads(this.halfDelayReads);
            this.sclLow();
            this.sdaHigh();
            return val;
        }

        /**
         * Performs an I2C write-then-read (Repeated START) transaction with zero heap allocations.
         * @param addr7 7-bit I2C slave address
         * @param writeBuf bytes to write (can be null/empty for read-only)
         * @param readBuf destination buffer for bytes to read (can be null/empty for write-only)
         */
        transaction(addr7: number, writeBuf: Buffer, readBuf: Buffer): boolean {
            if (!this.init()) return false;

            const tStart = control.micros();
            const writeLen = writeBuf ? writeBuf.length : 0;
            const readLen = readBuf ? readBuf.length : 0;

            if (!this.sdaRead()) {
                this.recoverBus();
            }

            let ok = this.sendStart();

            if (ok && writeLen > 0) {
                if (!this.writeByte((addr7 << 1) & 0xFE)) {
                    ok = false;
                } else {
                    for (let i = 0; i < writeLen; i++) {
                        if (!this.writeByte(writeBuf[i])) {
                            ok = false;
                            break;
                        }
                    }
                }
            }

            if (ok && readLen > 0) {
                if (writeLen > 0) {
                    // Repeated START
                    ok = this.sendStart();
                }
                if (ok && !this.writeByte(((addr7 << 1) & 0xFE) | 0x01)) {
                    ok = false;
                } else if (ok) {
                    for (let i = 0; i < readLen; i++) {
                        const b = this.readByte(i < readLen - 1);
                        if (b < 0) {
                            ok = false;
                            break;
                        }
                        readBuf[i] = b;
                    }
                }
            }

            this.sendStop();
            this.lastDurationUs = control.micros() - tStart;
            if (ok) {
                this.okCount++;
            } else {
                this.nackCount++;
            }
            return ok;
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
         * Scans 7-bit I2C addresses 0x01..0x77 and returns responding addresses.
         */
        scan(): number[] {
            const found: number[] = [];
            if (!this.init()) return found;
            for (let addr = 0x01; addr <= 0x77; addr++) {
                if (!this.sendStart()) {
                    this.sendStop();
                    break;
                }
                const ack = this.writeByte((addr << 1) & 0xFE);
                this.sendStop();
                if (ack) found.push(addr);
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
