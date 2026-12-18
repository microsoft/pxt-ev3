namespace sensors.internal {

    /**
     * Byte offsets in the 12-byte DEVCON structure shared across all 4 EV3 input ports
     * for kernel ioctl configuration calls.
     */
    export const enum DevConOff {
        Connection = 0, // int8[4]
        Type = 4, // int8[4]
        Mode = 8, // int8[4]
        Size = 12
    }

    /**
     * Byte offsets in the lms2012 TYPES structure returned by UART/I2C mode queries.
     */
    export const enum TypesOff {
        Name = 0, // int8[12]
        Type = 12, // int8
        Connection = 13, // int8
        Mode = 14, // int8
        DataSets = 15, // int8
        Format = 16, // int8
        Figures = 17, // int8
        Decimals = 18, // int8
        Views = 19, // int8
        RawMin = 20, // float32
        RawMax = 24, // float32
        PctMin = 28, // float32
        PctMax = 32, // float32
        SiMin = 36, // float32
        SiMax = 40, // float32
        InvalidTime = 44, // uint16
        IdValue = 46, // uint16
        Pins = 48, // int8
        Symbol = 49, // int8[5]
        Align = 54, // uint16
        Size = 56
    }

    /**
     * Linux ioctl command numbers for EV3 UART, I2C, and test-mode kernel drivers.
     */
    export const enum IO {
        UART_SET_CONN = 0xc00c7500,
        UART_READ_MODE_INFO = 0xc03c7501,
        UART_NACK_MODE_INFO = 0xc03c7502,
        UART_CLEAR_CHANGED = 0xc03c7503,
        IIC_SET_CONN = 0xc00c6902,
        IIC_READ_TYPE_INFO = 0xc03c6903,
        IIC_SETUP = 0xc04c6905,
        IIC_SET = 0xc02c6906,
        TST_PIN_ON = 0xc00b7401,
        TST_PIN_OFF = 0xc00b7402,
        TST_PIN_READ = 0xc00b7403,
        TST_PIN_WRITE = 0xc00b7404,
        TST_UART_ON = 0xc0487405,
        TST_UART_OFF = 0xc0487406,
        TST_UART_EN = 0xc0487407,
        TST_UART_DIS = 0xc0487408,
        TST_UART_READ = 0xc0487409,
        TST_UART_WRITE = 0xc048740a,
    }

    let analogMM: MMap; // Port connection states, analog pin ADC, battery telemetry - /dev/lms_analog
    let dcmMM: MMap; // NXT analog port Pin 5 / Pin 6 output control - /dev/lms_dcm
    let uartMM: MMap; // EV3 UART sensor ring buffers and status - /dev/lms_uart
    let i2cMM: MMap; // EV3 I2C sensor buffers and ioctl - /dev/lms_iic

    let devcon: Buffer; // Shared 12-byte DEVCON buffer (connection/type/mode for ports 1..4)
    let devPoller: Poller; // Background poller (900 ms) watching port plug/unplug changes
    let sensorInfos: SensorInfo[]; // Per-port state and registered Sensor instances (indices 0..3)

    /**
     * Returns the lazily allocated 12-byte DEVCON buffer used for input port ioctl calls.
     */
    export function getDevcon(): Buffer {
        if (!devcon) {
            devcon = output.createBuffer(DevConOff.Size);
        }
        return devcon;
    }

    /**
     * Converts a NUL-terminated Buffer of printable ASCII bytes (0x20..0x7E) into a string.
     * Stops at the first 0 byte and returns an empty string if any non-printable byte is encountered.
     */
    export function bufferToString(buf: Buffer): string {
        let s = '';
        for (let i = 0; i < buf.length; i++) {
            const c = buf[i];
            if (c === 0) break;
            if (c < 0x20 || c > 0x7e) return '';
            s += String.fromCharCode(c);
        }
        return s;
    }

    /**
     * Returns the lazily mapped /dev/lms_analog device memory (port connections, analog pins, and battery ADC).
     */
    export function getAnalogMM(): MMap {
        if (!analogMM) {
            analogMM = control.mmap("/dev/lms_analog", AnalogOff.Size, 0);
            if (!analogMM) control.fail("no analog sensor");
        }
        return analogMM;
    }

    /**
     * Returns the lazily mapped /dev/lms_dcm device used to control NXT analog port pin outputs.
     */
    export function getDcmMM(): MMap {
        if (!dcmMM) {
            dcmMM = control.mmap("/dev/lms_dcm", 0, 0);
            if (!dcmMM) control.fail("no dcm device");
        }
        return dcmMM;
    }

    /**
     * Returns the lazily mapped /dev/lms_uart device memory for EV3 UART sensors.
     */
    export function getUartMM(): MMap {
        if (!uartMM) {
            uartMM = control.mmap("/dev/lms_uart", UartOff.Size, 0);
            if (!uartMM) control.fail("no uart sensor");
        }
        return uartMM;
    }

    /**
     * Returns the lazily mapped /dev/lms_iic device memory for kernel-managed NXT/EV3 I2C sensors.
     */
    export function getI2cMM(): MMap {
        if (!i2cMM) {
            i2cMM = control.mmap("/dev/lms_iic", IICOff.Size, 0);
            if (!i2cMM) control.fail("no iic sensor");
        }
        return i2cMM;
    }

    /**
     * Initializes input port metadata, memory-mapped kernel devices, and the background device-detection poller.
     */
    export function init() {
        if (sensorInfos) return;

        sensorInfos = [];
        for (let i = 0; i < DAL.NUM_INPUTS; ++i) {
            sensorInfos.push(new SensorInfo(i));
        }

        getDevcon();
        getAnalogMM();
        getDcmMM();
        getUartMM();
        getI2cMM();

        devPoller = new Poller(900, () => { return hashDevices(); },
            (prev, curr) => {
                detectDevices();
            }
        );
    }

    /**
     * Returns all currently connected and active sensors across input ports 1..4.
     */
    export function getActiveSensors(): Sensor[] {
        init();
        return sensorInfos.filter(si => si.sensor && si.sensor.isActive()).map(si => <Sensor>si.sensor);
    }

    /**
     * Returns true if the given 0-based input port (0..3) is claimed by userspace direct I2C.
     */
    export function isDirectI2cPortClaimed(port: number): boolean {
        return !!sensorInfos && port >= 0 && port < DAL.NUM_INPUTS && sensorInfos[port].directI2cClaimed;
    }

    /**
     * Marks a 0-based input port (0..3) as claimed by userspace direct I2C and detaches any kernel sensor state on it.
     */
    export function detachDirectI2cPort(port: number) {
        init();
        if (port < 0 || port >= DAL.NUM_INPUTS) return;
        const si = sensorInfos[port];
        si.directI2cClaimed = true;
        si.sensor = undefined;
        si.connType = DAL.CONN_NONE;
        si.devType = DAL.DEVICE_TYPE_NONE;
    }

    /**
     * Computes a hash of the current connection types across all 4 input ports to detect plug/unplug events.
     */
    function hashDevices(): number {
        const conns = analogMM.slice(AnalogOff.InConn, DAL.NUM_INPUTS);
        let r = 0;
        for (let i = 0; i < conns.length; ++i) {
            r = conns[i] + (r << 6) + (r << 16) - r;
        }
        return r;
    }

    /**
     * Scans all 4 input ports for newly connected or disconnected sensors and activates matching Sensor instances.
     */
    function detectDevices() {
        control.dmesg(`DETECT DEVICES (hash ${hashDevices()})`);
        const inDcm = analogMM.slice(AnalogOff.InDcm, DAL.NUM_INPUTS);
        const inConn = analogMM.slice(AnalogOff.InConn, DAL.NUM_INPUTS);

        for (const sensorInfo of sensorInfos) {
            if (sensorInfo.directI2cClaimed) continue;
            const newConn = inConn[sensorInfo.port];
            if (newConn == sensorInfo.connType && sensorInfo.sensor && sensorInfo.sensor.isActive()) {
                continue;
            }
            sensorInfo.connType = newConn;
            sensorInfo.devType = DAL.DEVICE_TYPE_NONE;
            if (newConn == DAL.CONN_INPUT_UART) {
                const status = getUartStatus(sensorInfo.port);
                control.dmesg(`new UART connection at port ${sensorInfo.port} with status ${status}`);
                updateUartMode(sensorInfo.port, 0);
            } else if (newConn == DAL.CONN_NXT_IIC) {
                sensorInfo.devType = DAL.DEVICE_TYPE_IIC_UNKNOWN;
                sensorInfo.i2cId = readI2cId(sensorInfo.port);
                control.dmesg(`new I2C connection at port ${sensorInfo.port} with ID ${sensorInfo.i2cId.length}`);
            } else if (newConn == DAL.CONN_NXT_DUMB) {
                sensorInfo.devType = inDcm[sensorInfo.port];
                control.dmesg(`new NXT DUMB connection at port ${sensorInfo.port} dev type ${sensorInfo.devType}`);
                setAnalogMode(sensorInfo.port, sensorInfo.devType, 0);
            } else if (newConn == DAL.CONN_INPUT_DUMB) {
                //sensorInfo.devType = inDcm[sensorInfo.port]; // We get the result DEVICE_TYPE_UNKNOWN
                sensorInfo.devType = DAL.DEVICE_TYPE_TOUCH; // TODO? for now assume touch
                control.dmesg(`new DUMB connection at ${sensorInfo.port} dev type ${sensorInfo.devType}`);
            } else if (newConn == DAL.CONN_NONE || newConn == 0) {
                control.dmesg(`disconnect at port ${sensorInfo.port}`);
            } else {
                control.dmesg(`unknown connection type ${newConn} at port ${sensorInfo.port}`);
            }
        }

        const uartSens = sensorInfos.filter(si => si.connType == DAL.CONN_INPUT_UART).length;
        if (uartSens > 0) {
            setUartModes();
            for (const sensorInfo of sensorInfos.filter(si => si.connType == DAL.CONN_INPUT_UART && si.devType == DAL.CONN_NONE)) {
                const uinfo = readUartInfo(sensorInfo.port, 0);
                sensorInfo.devType = uinfo[TypesOff.Type];
                const mode = uinfo[TypesOff.Mode];
                control.dmesg(`UART type ${sensorInfo.devType} mode ${mode} at port ${sensorInfo.port}`);
            }
        }

        control.dmesg(`UPDATE SENSOR STATUS`);
        for (const sensorInfo of sensorInfos.filter(si => !si.sensor && !si.directI2cClaimed)) {
            if (sensorInfo.devType == DAL.DEVICE_TYPE_IIC_UNKNOWN) {
                sensorInfo.sensor = sensorInfo.i2cId
                    ? (<I2cSensor[]>sensorInfo.sensors.filter(s => s instanceof I2cSensor)).filter(s => s._i2cId() == sensorInfo.i2cId)[0]
                    : undefined;
                if (!sensorInfo.sensor) {
                    control.dmesg(`sensor not found for i2cId=${sensorInfo.i2cId || "<empty>"} at port ${sensorInfo.port}`);
                } else {
                    control.dmesg(`sensor connected i2cId=${sensorInfo.i2cId} at port ${sensorInfo.port}`);
                    sensorInfo.sensor._activated();
                }
            } else if (sensorInfo.devType != DAL.DEVICE_TYPE_NONE) {
                sensorInfo.sensor = sensorInfo.sensors.filter(s => s._deviceType() == sensorInfo.devType)[0];
                if (!sensorInfo.sensor) {
                    control.dmesg(`sensor not found for type=${sensorInfo.devType} at port ${sensorInfo.port}`);
                } else {
                    control.dmesg(`sensor connected type=${sensorInfo.devType} at port ${sensorInfo.port}`);
                    sensorInfo.sensor._activated();
                }
            }
        }

        control.dmesg(`DETECT DEVICES DONE`);
    }

    /**
     * Periodically polls a numeric value in the background and invokes a callback whenever the value changes.
     */
    export class Poller {

        private query: () => number;
        private update: (previous: number, current: number) => void;
        public interval: number;

        private previousValue: number;
        private currentValue: number;
        private lastQuery: number; // track down the last time we did a query/update cycle
        private lastPause: number; // track down the last time we pause in the sensor polling loop

        /**
         * Creates and starts a background poller.
         * @param interval polling period in milliseconds
         * @param query function that samples the current numeric value
         * @param update callback invoked when the sampled value changes
         */
        constructor(interval: number, query: () => number, update: (previous: number, current: number) => void) {
            this.interval = interval | 0;
            this.query = query;
            this.update = update;
            this.previousValue = 0;
            this.currentValue = 0;
            this.lastQuery = 0;
            this.lastPause = 0;

            this.poll();
        }

        /**
         * Forces an immediate poll if the background loop is behind schedule, then yields to let events run.
         */
        poke(): void {
            const now = control.millis();
            if (now - this.lastQuery >= this.interval * 2) {
                this.queryAndUpdate(); // sensor poller is not allowed to run
            }
            control.cooperate(); // allow events to trigger
        }

        private queryAndUpdate() {
            this.lastQuery = control.millis();
            this.currentValue = this.query();
            if (this.previousValue != this.currentValue) {
                this.update(this.previousValue, this.currentValue);
                this.previousValue = this.currentValue;
            }
        }

        private poll() {
            control.runInBackground(() => {
                pause(this.interval);
                this.lastQuery = this.lastPause = control.millis();
                this.previousValue = this.currentValue = this.query();
                this.update(this.previousValue, this.currentValue);
                while (true) {
                    this.lastPause = control.millis();
                    pause(this.interval);
                    this.queryAndUpdate();
                }
            })
        }
    }

    /**
     * Tracks connection state, registered sensor instances, and background polling for a single EV3 input port.
     */
    class SensorInfo {

        port: number;
        sensor?: Sensor;
        sensors: Sensor[];
        connType: number;
        devType: number;
        i2cId: string;
        directI2cClaimed: boolean;
        poller: Poller;

        constructor(p: number) {
            this.port = p;
            this.connType = DAL.CONN_NONE;
            this.devType = DAL.DEVICE_TYPE_NONE;
            this.i2cId = '';
            this.directI2cClaimed = false;
            this.sensors = [];
            this.poller = new Poller(25, () => this.query(), (prev, curr) => this.update(prev, curr));
        }

        poke() {
            this.poller.poke();
        }

        private query() {
            if (this.sensor) return this.sensor._query()[0];
            return 0;
        }

        private update(prev: number, curr: number) {
            if (this.sensor) this.sensor._update(prev, curr);
        }
    }

    /**
     * Base class for all EV3 input-port sensors (ports 1..4).
     */
    export class Sensor extends control.Component {

        protected _port: number; // this is 0-based

        /**
         * Registers a sensor on the given 1-based EV3 input port (1..4).
         */
        constructor(port_: number) {
            super();
            if (!(1 <= port_ && port_ <= DAL.NUM_INPUTS)) {
                control.panic(120);
            }
            this._port = port_ - 1;
            init();
            sensorInfos[this._port].sensors.push(this);
            this.markUsed();
        }

        /**
         * Triggers a cooperative sensor poll on this port if the sensor is active.
         */
        poke() {
            if (this.isActive()) {
                sensorInfos[this._port].poke();
            }
        }

        /**
         * Notifies the runtime/simulator that this sensor is referenced on its port.
         */
        markUsed() {
            sensors.__sensorUsed(this._port, this._deviceType());
        }

        /**
         * Called by device detection when a matching physical sensor is connected on this port.
         */
        _activated() {
            // Pass
        }

        /**
         * Returns the 1-based input port number (1..4).
         */
        port() {
            return this._port + 1;
        }

        /**
         * Returns true if this sensor instance is currently active on its input port.
         */
        isActive() {
            return sensorInfos[this._port].sensor == this;
        }

        /**
         * Samples current sensor values for background polling and UI status display.
         */
        _query(): number[] {
            return [0];
        }

        /**
         * Formats current sensor readings as display strings for the brick status bar.
         */
        _info(): string[] {
            return [this._query()[0].toString()];
        }

        /**
         * Called by the port poller when the primary queried value changes.
         */
        _update(prev: number, curr: number) {
            // Pass
        }

        /**
         * Returns the EV3 DAL device type identifier expected by this sensor class.
         */
        _deviceType() {
            return 0;
        }
    }
}
