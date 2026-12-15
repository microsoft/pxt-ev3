namespace sensors.internal {

    const UART_PORT_CHANGED = 1;
    const UART_DATA_READY = 8;

    /**
     * Byte offsets in the /dev/lms_uart memory-mapped device structure.
     */
    export const enum UartOff {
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
     * Byte offsets in the UARTCTL structure passed to IO.UART_READ_MODE_INFO.
     */
    const enum UartCtlOff {
        TypeData = 0, // Types
        Port = 56, // int8
        Mode = 57, // int8
        Size = 58
    }

    /**
     * Reads mode descriptor metadata (TYPES) for a UART sensor on a 0-based input port (0..3).
     */
    export function readUartInfo(port: number, mode: number) {
        let buf = output.createBuffer(UartCtlOff.Size);
        buf[UartCtlOff.Port] = port;
        buf[UartCtlOff.Mode] = mode;
        getUartMM().ioctl(IO.UART_READ_MODE_INFO, buf);
        //control.dmesg(`UART_READ_MODE p:${port} t:${buf[TypesOff.Type]} c:${buf[TypesOff.Connection]} m:${buf[TypesOff.Mode]} n:${buf.slice(0, 12).toHex()}`);
        return buf;
    }

    /**
     * Resets the UART driver state on a 0-based input port (0..3) by setting its connection to CONN_NONE.
     */
    function uartReset(port: number) {
        if (port < 0) return;
        control.dmesg(`UART reset at ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_NONE);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, 0);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, 0);
        getUartMM().ioctl(IO.UART_SET_CONN, devcon);
    }

    /**
     * Returns the current UART status bitmask (UART_PORT_CHANGED, UART_DATA_READY) for a 0-based port (0..3).
     */
    export function getUartStatus(port: number) {
        if (port < 0) return 0;
        return getUartMM().getNumber(NumberFormat.Int8LE, UartOff.Status + port);
    }

    /**
     * Polls UART status on a 0-based port until it becomes non-zero or retries expire (~500 ms).
     */
    function waitNonZeroUartStatus(port: number) {
        let retry = 20;
        while (retry-- > 0) {
            const s = getUartStatus(port);
            if (s) return s;
            control.dmesg(`UART status 0 at port ${port}, waiting...`);
            pause(25);
        }
        return 0;
    }

    /**
     * Acknowledges UART_PORT_CHANGED on a 0-based port until UART_DATA_READY is asserted.
     */
    function uartClearChange(port: number) {
        control.dmesg(`UART clear change at port ${port}`);
        const devcon = getDevcon();
        const uartMM = getUartMM();
        while (true) {
            let status = getUartStatus(port);
            if (port < 0) break;

            if ((status & UART_DATA_READY) != 0 && (status & UART_PORT_CHANGED) == 0) break;

            devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_INPUT_UART);
            devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, 0);
            devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, 0);
            control.dmesg(`UART_CLEAR_CHANGED status ${status} ${devcon.toHex()}`);
            uartMM.ioctl(IO.UART_CLEAR_CHANGED, devcon);

            uartMM.setNumber(NumberFormat.Int8LE, UartOff.Status + port, getUartStatus(port) & 0xfffe);
            pause(10);
        }
    }

    /**
     * Applies the current DEVCON configuration to all connected UART ports and waits for data readiness.
     */
    export function setUartModes() {
        const devcon = getDevcon();
        control.dmesg(`UART_SET_CONN ${devcon.toHex()}`);
        getUartMM().ioctl(IO.UART_SET_CONN, devcon);
        const ports: number[] = [];
        for (let port = 0; port < DAL.NUM_INPUTS; ++port) {
            if (devcon.getNumber(NumberFormat.Int8LE, DevConOff.Connection + port) == DAL.CONN_INPUT_UART) {
                ports.push(port);
            }
        }

        while (ports.length) {
            const port = ports.pop();
            const status = waitNonZeroUartStatus(port);
            control.dmesg(`UART status ${status} at port ${port}`);
            if (!(status & UART_DATA_READY)) {
                setUartMode(port, devcon[DevConOff.Mode + port]);
            }
        }
    }

    /**
     * Writes the requested UART connection and mode for a 0-based port (0..3) into the shared DEVCON buffer.
     */
    export function updateUartMode(port: number, mode: number) {
        control.dmesg(`UART update mode to ${mode} at port ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_INPUT_UART);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, 33);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, mode);
    }

    /**
     * Switches a UART sensor on a 0-based port (0..3) to the given mode and blocks until UART_DATA_READY is set.
     */
    function setUartMode(port: number, mode: number) {
        const devcon = getDevcon();
        while (true) {
            if (port < 0) return;
            updateUartMode(port, mode);
            control.dmesg(`UART_SET_CONN ${devcon.toHex()}`);
            getUartMM().ioctl(IO.UART_SET_CONN, devcon);
            let status = waitNonZeroUartStatus(port);
            if (status & UART_PORT_CHANGED) {
                control.dmesg(`UART clear changed at port ${port}`);
                uartClearChange(port);
            } else {
                control.dmesg(`UART status ${status} at port ${port}`);
                if (status & UART_DATA_READY) break;
            }
            pause(10);
        }
    }

    /**
     * Reads the latest raw UART data frame from the ring buffer for a 0-based port (0..3).
     */
    function getUartBytes(port: number): Buffer {
        if (port < 0) return output.createBuffer(DAL.MAX_DEVICE_DATALENGTH);
        const uartMM = getUartMM();
        let index = uartMM.getNumber(NumberFormat.UInt16LE, UartOff.Actual + port * 2);
        return uartMM.slice(
            UartOff.Raw + DAL.MAX_DEVICE_DATALENGTH * 300 * port + DAL.MAX_DEVICE_DATALENGTH * index,
            DAL.MAX_DEVICE_DATALENGTH);
    }

    /**
     * Reads a typed number at the given byte offset from the latest UART data frame for a 0-based port (0..3).
     */
    function getUartNumber(fmt: NumberFormat, off: number, port: number): number {
        if (port < 0) return 0;
        const uartMM = getUartMM();
        const index = uartMM.getNumber(NumberFormat.UInt16LE, UartOff.Actual + port * 2);
        return uartMM.getNumber(fmt,
            UartOff.Raw + DAL.MAX_DEVICE_DATALENGTH * 300 * port + DAL.MAX_DEVICE_DATALENGTH * index + off);
    }

    /**
     * Base class for EV3 UART sensors (Color, Ultrasonic, Gyro, Infrared).
     */
    export class UartSensor extends Sensor {

        protected mode: number; // the mode user asked for
        protected realMode: number; // the mode the hardware is in

        constructor(port: number) {
            super(port);
            this.mode = 0;
            this.realMode = 0;
        }

        _activated() {
            this.realMode = 0;
            this._setMode(this.mode);
        }

        /**
         * Returns the raw kernel UART status flags for this sensor's port.
         */
        getStatus() {
            return getUartStatus(this._port);
        }

        /**
         * Requests a hardware UART mode and switches the sensor if it is active.
         */
        protected _setMode(m: number) {
            let v = m | 0;
            this.mode = v;
            if (!this.isActive()) return;
            if (this.realMode != this.mode) {
                control.dmesg(`_setMode p=${this._port} m: ${this.realMode} -> ${v}`);
                this.realMode = v;
                setUartMode(this._port, v);
            }
        }

        /**
         * Returns the latest raw UART payload buffer (or zeroed buffer if inactive).
         */
        getBytes(): Buffer {
            return getUartBytes(this.isActive() ? this._port : -1);
        }

        /**
         * Reads a typed numeric value at byte offset `off` from the latest UART payload (or 0 if inactive).
         */
        getNumber(fmt: NumberFormat, off: number) {
            if (!this.isActive()) return 0;
            return getUartNumber(fmt, off, this._port);
        }

        /**
         * Resets the UART connection on this port and forces a mode re-sync on next activation.
         */
        reset() {
            if (this.isActive()) uartReset(this._port);
            this.realMode = -1;
        }
    }
}
