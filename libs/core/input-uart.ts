namespace sensors.internal {

    const UART_PORT_CHANGED = 1;
    const UART_DATA_READY = 8;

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

    const enum UartCtlOff {
        TypeData = 0, // Types
        Port = 56, // int8
        Mode = 57, // int8
        Size = 58
    }

    export function readUartInfo(port: number, mode: number) {
        let buf = output.createBuffer(UartCtlOff.Size);
        buf[UartCtlOff.Port] = port;
        buf[UartCtlOff.Mode] = mode;
        getUartMM().ioctl(IO.UART_READ_MODE_INFO, buf);
        //control.dmesg(`UART_READ_MODE p:${port} t:${buf[TypesOff.Type]} c:${buf[TypesOff.Connection]} m:${buf[TypesOff.Mode]} n:${buf.slice(0, 12).toHex()}`);
        return buf;
    }

    function uartReset(port: number) {
        if (port < 0) return;
        control.dmesg(`UART reset at ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_NONE);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, 0);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, 0);
        getUartMM().ioctl(IO.UART_SET_CONN, devcon);
    }

    export function getUartStatus(port: number) {
        if (port < 0) return 0;
        return getUartMM().getNumber(NumberFormat.Int8LE, UartOff.Status + port);
    }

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

    export function updateUartMode(port: number, mode: number) {
        control.dmesg(`UART update mode to ${mode} at port ${port}`);
        const devcon = getDevcon();
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Connection + port, DAL.CONN_INPUT_UART);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Type + port, 33);
        devcon.setNumber(NumberFormat.Int8LE, DevConOff.Mode + port, mode);
    }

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

    function getUartBytes(port: number): Buffer {
        if (port < 0) return output.createBuffer(DAL.MAX_DEVICE_DATALENGTH);
        const uartMM = getUartMM();
        let index = uartMM.getNumber(NumberFormat.UInt16LE, UartOff.Actual + port * 2);
        return uartMM.slice(
            UartOff.Raw + DAL.MAX_DEVICE_DATALENGTH * 300 * port + DAL.MAX_DEVICE_DATALENGTH * index,
            DAL.MAX_DEVICE_DATALENGTH);
    }

    function getUartNumber(fmt: NumberFormat, off: number, port: number): number {
        if (port < 0) return 0;
        const uartMM = getUartMM();
        const index = uartMM.getNumber(NumberFormat.UInt16LE, UartOff.Actual + port * 2);
        return uartMM.getNumber(fmt,
            UartOff.Raw + DAL.MAX_DEVICE_DATALENGTH * 300 * port + DAL.MAX_DEVICE_DATALENGTH * index + off);
    }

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

        getStatus() {
            return getUartStatus(this._port);
        }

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

        getBytes(): Buffer {
            return getUartBytes(this.isActive() ? this._port : -1);
        }

        getNumber(fmt: NumberFormat, off: number) {
            if (!this.isActive()) return 0;
            return getUartNumber(fmt, off, this._port);
        }

        reset() {
            if (this.isActive()) uartReset(this._port);
            this.realMode = -1;
        }
    }
}
