namespace sensors.internal {

    export const enum DevConOff {
        Connection = 0, // int8[4]
        Type = 4, // int8[4]
        Mode = 8, // int8[4]
        Size = 12
    }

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

    export let analogMM: MMap;
    export let dcmMM: MMap;
    export let uartMM: MMap;
    export let i2cMM: MMap;
    let powerMM: MMap;

    export let devcon: Buffer;
    let devPoller: Poller;
    export let sensorInfos: SensorInfo[];
    export const fastI2cClaimed: boolean[] = [false, false, false, false];

    export function bufferToString(buf: Buffer): string {
        let s = '';
        for (let i = 0; i < buf.length; i++) {
            s += String.fromCharCode(buf[i]);
        }
        return s;
    }

    export function init() {
        if (sensorInfos) return;

        sensorInfos = [];
        for (let i = 0; i < DAL.NUM_INPUTS; ++i) sensorInfos.push(new SensorInfo(i));
        devcon = output.createBuffer(DevConOff.Size);

        analogMM = control.mmap("/dev/lms_analog", AnalogOff.Size, 0);
        if (!analogMM) control.fail("no analog sensor");

        dcmMM = control.mmap("/dev/lms_dcm", 0, 0);
        if (!dcmMM) control.fail("no dcm device");

        uartMM = control.mmap("/dev/lms_uart", UartOff.Size, 0);
        if (!uartMM) control.fail("no uart sensor");

        i2cMM = control.mmap("/dev/lms_iic", IICOff.Size, 0);
        if (!i2cMM) control.fail("no iic sensor");

        powerMM = control.mmap("/dev/lms_power", 2, 0);

        devPoller = new Poller(900, () => { return hashDevices(); },
            (prev, curr) => {
                detectDevices();
            }
        );
    }

    export function getActiveSensors(): Sensor[] {
        init();
        return sensorInfos.filter(si => si.sensor && si.sensor.isActive()).map(si => si.sensor);
    }

    function hashDevices(): number {
        const conns = analogMM.slice(AnalogOff.InConn, DAL.NUM_INPUTS);
        let r = 0;
        for (let i = 0; i < conns.length; ++i) {
            r = conns[i] + (r << 6) + (r << 16) - r;
        }
        return r;
    }

    function detectDevices() {
        control.dmesg(`DETECT DEVICES (hash ${hashDevices()})`);
        const inDcm = analogMM.slice(AnalogOff.InDcm, DAL.NUM_INPUTS);
        const inConn = analogMM.slice(AnalogOff.InConn, DAL.NUM_INPUTS);

        for (const sensorInfo of sensorInfos) {
            if (fastI2cClaimed[sensorInfo.port]) continue;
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
        for (const sensorInfo of sensorInfos.filter(si => !si.sensor && !fastI2cClaimed[si.port])) {
            if (sensorInfo.devType == DAL.DEVICE_TYPE_IIC_UNKNOWN) {
                sensorInfo.sensor = (<I2cSensor[]>sensorInfo.sensors).filter(s => s._i2cId() == sensorInfo.i2cId)[0];
                if (!sensorInfo.sensor) {
                    control.dmesg(`sensor not found for i2cId=${sensorInfo.i2cId} at port ${sensorInfo.port}`);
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

    export class Poller {

        private query: () => number;
        private update: (previous: number, current: number) => void;
        public interval: number;

        private previousValue: number;
        private currentValue: number;
        private lastQuery: number; // track down the last time we did a query/update cycle
        private lastPause: number; // track down the last time we pause in the sensor polling loop

        constructor(interval: number, query: () => number, update: (previous: number, current: number) => void) {
            this.interval = interval | 0;
            this.query = query;
            this.update = update;

            this.poll();
        }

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

    export class SensorInfo {

        port: number;
        sensor: Sensor;
        sensors: Sensor[];
        connType: number;
        devType: number;
        i2cId: string;
        poller: Poller;

        constructor(p: number) {
            this.port = p;
            this.connType = DAL.CONN_NONE;
            this.devType = DAL.DEVICE_TYPE_NONE;
            this.i2cId = '';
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

    export class Sensor extends control.Component {

        protected _port: number; // this is 0-based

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

        poke() {
            if (this.isActive()) {
                sensorInfos[this._port].poke();
            }
        }

        markUsed() {
            sensors.__sensorUsed(this._port, this._deviceType());
        }

        _activated() {
            // Pass
        }

        // 1-based
        port() {
            return this._port + 1;
        }

        isActive() {
            return sensorInfos[this._port].sensor == this;
        }

        _query(): number[] {
            return [0];
        }

        _info(): string[] {
            return [this._query()[0].toString()];
        }

        _update(prev: number, curr: number) {
            // Pass
        }

        _deviceType() {
            return 0;
        }
    }

    // --- Battery ---
    const ADC_REF = 5000; //!< [mV]  maximal value on ADC
    const ADC_RES = 4095; //!< [CNT] maximal count on ADC
    // see c_ui.c
    const SHUNT_IN = 0.11; //  [Ohm]
    const AMP_CIN = 22.0; //  [Times]

    const EP2_SHUNT_IN = 0.05; //  [Ohm]
    const EP2_AMP_CIN = 15.0;  //  [Times]

    const SHUNT_OUT = 0.055; //  [Ohm]
    const AMP_COUT = 19.0; //  [Times]

    const VCE = 0.05; //  [V]
    const AMP_VIN = 0.5; //  [Times]

    const AVR_CIN = 300;
    const AVR_COUT = 30;
    const AVR_VIN = 30;
    // lms2012
    const BATT_INDICATOR_HIGH = 7500; //!< Battery indicator high [mV]
    const BATT_INDICATOR_LOW = 6200; //!< Battery indicator low [mV]
    const ACCU_INDICATOR_HIGH = 7500; //!< Rechargeable battery indicator high [mV]
    const ACCU_INDICATOR_LOW = 7100; //!< Rechargeable battery indicator low [mV]

    export interface BatteryInfo {
        level: number;
        Ibatt: number,
        Vbatt: number,
        Imotor: number
    }

    let batteryInfo: {
        CinCnt: number;
        CoutCnt: number;
        VinCnt: number;
    };
    let batteryVMin: number;
    let batteryVMax: number;

    function CNT_V(C: number) {
        return ((C * ADC_REF) / (ADC_RES * 1000.0));
    }

    function updateBatteryInfo() {
        let CinCnt = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.BatteryCurrent);
        let CoutCnt = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.MotorCurrent);
        let VinCnt = analogMM.getNumber(NumberFormat.Int16LE, AnalogOff.Cell123456);
        if (!batteryInfo) {
            batteryVMin = BATT_INDICATOR_LOW;
            batteryVMax = BATT_INDICATOR_HIGH;
            if (powerMM) {
                const accu = powerMM.getNumber(NumberFormat.UInt8LE, 0);
                if (accu > 0) {
                    control.dmesg("rechargeable battery");
                    batteryVMin = ACCU_INDICATOR_LOW;
                    batteryVMax = ACCU_INDICATOR_HIGH;
                }
            }
            batteryInfo = {
                CinCnt: CinCnt,
                CoutCnt: CoutCnt,
                VinCnt: VinCnt
            };
            // update in background
            control.runInParallel(() => forever(updateBatteryInfo));
        } else {
            CinCnt = batteryInfo.CinCnt = ((batteryInfo.CinCnt * (AVR_CIN - 1)) + CinCnt) / AVR_CIN;
            CoutCnt = batteryInfo.CoutCnt = ((batteryInfo.CoutCnt * (AVR_COUT - 1)) + CoutCnt) / AVR_COUT;
            VinCnt = batteryInfo.VinCnt = ((batteryInfo.VinCnt * (AVR_VIN - 1)) + VinCnt) / AVR_VIN;
        }
    }

    export function getBatteryInfo(): BatteryInfo {
        init();
        if (!batteryInfo) updateBatteryInfo();
        const CinCnt = batteryInfo.CinCnt;
        const CoutCnt = batteryInfo.CoutCnt;
        const VinCnt = batteryInfo.VinCnt;

        const CinV = CNT_V(CinCnt) / AMP_CIN;
        const Vbatt = CNT_V(VinCnt) / AMP_VIN + CinV + VCE;
        const Ibatt = CinV / SHUNT_IN;
        const CoutV = CNT_V(CoutCnt) / AMP_COUT;
        const Imotor = CoutV / SHUNT_OUT;
        const level = Math.max(0, Math.min(100, Math.floor((Vbatt * 1000.0 - batteryVMin)
            / (batteryVMax - batteryVMin) * 100)));

        return {
            level: level,
            Vbatt: Vbatt,
            Ibatt: Ibatt,
            Imotor: Imotor
        };
    }
}

namespace sensors {

    export enum ThresholdState {
        Normal = 1,
        High = 2,
        Low = 3,
    }

    export class ThresholdDetector {
        public id: number;
        private min: number;
        private max: number;
        private lowThreshold: number;
        private highThreshold: number;
        public level: number;
        public state: ThresholdState;

        constructor(id: number, min = 0, max = 100, lowThreshold = 20, highThreshold = 80) {
            this.id = id;
            this.min = min;
            this.max = max;
            this.lowThreshold = lowThreshold;
            this.highThreshold = highThreshold;
            this.level = Math.ceil((max - min) / 2);
            this.state = ThresholdState.Normal;
        }

        public setLevel(level: number) {
            if (this == null) return;
            this.level = this.clampValue(level);

            if (this.level >= this.highThreshold) {
                this.setState(ThresholdState.High);
            } else if (this.level <= this.lowThreshold) {
                this.setState(ThresholdState.Low);
            } else {
                const interval = (this.highThreshold - this.lowThreshold) / 6;
                if ((this.state == ThresholdState.High && this.level < this.highThreshold - interval) ||
                    (this.state == ThresholdState.Low && this.level > this.lowThreshold + interval)) {
                    this.setState(ThresholdState.Normal);
                }
            }
        }

        public threshold(t: ThresholdState): number {
            switch (t) {
                case ThresholdState.High: return this.highThreshold;
                case ThresholdState.Low: return this.lowThreshold;
                default: return (this.max - this.min) / 2;
            }
        }

        public setLowThreshold(value: number) {
            this.lowThreshold = this.clampValue(value);
            this.highThreshold = Math.max(this.lowThreshold + 1, this.highThreshold);
        }

        public setHighThreshold(value: number) {
            this.highThreshold = this.clampValue(value);
            this.lowThreshold = Math.min(this.highThreshold - 1, this.lowThreshold);
        }

        private clampValue(value: number) {
            if (value < this.min) {
                return this.min;
            } else if (value > this.max) {
                return this.max;
            }
            return value;
        }

        private setState(state: ThresholdState) {
            if (this.state == state) return;

            this.state = state;
            switch (state) {
                case ThresholdState.High:
                    control.raiseEvent(this.id, ThresholdState.High);
                    break;
                case ThresholdState.Low:
                    control.raiseEvent(this.id, ThresholdState.Low);
                    break;
            }
        }
    }
}
