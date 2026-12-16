namespace pxsim {

    export enum AnalogOff {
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

    export class EV3AnalogState {
        
        constructor() {
            let data = new Uint8Array(5172);
            MMapMethods.register("/dev/lms_analog", {
                data,
                beforeMemRead: () => {
                    //console.log("analog before read");
                    const board = ev3board();
                    const battery = board.batteryState.sampleAdc(board);
                    util.map16Bit(data, AnalogOff.BatteryTemp, battery.temp);
                    util.map16Bit(data, AnalogOff.MotorCurrent, battery.motorCurrent);
                    util.map16Bit(data, AnalogOff.BatteryCurrent, battery.batteryCurrent);
                    util.map16Bit(data, AnalogOff.Cell123456, battery.cell123456);
                    const inputNodes = board.getInputNodes();
                    for (let port = 0; port < DAL.NUM_INPUTS; port++) {
                        const node = inputNodes[port];
                        if (!node) continue;

                        switch (node.getInterface()) {
                            case DeviceInterface.Uart:
                                data[AnalogOff.InConn + port] = DAL.CONN_INPUT_UART;
                                break;
                            case DeviceInterface.Analog:
                                data[AnalogOff.InDcm + port] = node.getDeviceType();
                                data[AnalogOff.InConn + port] = (node.getFamily() === DeviceFamily.NXT) ? DAL.CONN_NXT_DUMB : DAL.CONN_INPUT_DUMB;
                                if (node.hasData()) {
                                    //data[AnalogOff.InPin6 + 2 * port] = node.getValue();
                                    util.map16Bit(data, (node as AnalogSensorNode).getAnalogPin() + 2 * port, Math.floor(node.getValue()));
                                }
                                break;
                            case DeviceInterface.I2C:
                                data[AnalogOff.InConn + port] = DAL.CONN_NXT_IIC;
                                break;
                            default:
                                data[AnalogOff.InConn + port] = DAL.CONN_NONE;
                                break;
                        }
                    }
                },
                read: buf => {
                    let v = "vSIM";
                    for (let i = 0; i < buf.data.length; ++i)
                        buf.data[i] = v.charCodeAt(i) || 0;
                    return buf.data.length;
                },
                write: buf => {
                    return 2;
                },
                ioctl: (id, buf) => {
                    //console.log("ioctl: " + id);
                    for (let port = 0; port < DAL.NUM_INPUTS; port++) {
                        const connection = buf.data[DevConOff.Connection + port];
                        const type = buf.data[DevConOff.Type + port];
                        const mode = buf.data[DevConOff.Mode + port];
                        //console.log(`${port}, mode: ${mode}`);
                        const node = ev3board().getInputNodes()[port];
                        if (node) node.setMode(mode);
                    }
                    return 2;
                }
            })
        }
    }
}