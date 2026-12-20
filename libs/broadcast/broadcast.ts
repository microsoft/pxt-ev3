/**
 * Message broadcasting.
 */
//% block="Broadcast"
//% color="#7fe15b"
//% icon="\uf27a"
//% weight=80
//% advanced=true
//% help=broadcast
namespace broadcast {

    const broadcastEventId = control.allocateNotifyEvent();
    const broadcastDoneEventId = control.allocateNotifyEvent();

    /**
     * Normalizes a message ID to a 16-bit event value shifted by 1.
     * @param id raw message ID, eg: 0
     */
    function normalizeId(id: number) {
        // upper ids are reserved for answer
        return ((id + 1) | 0) & 0xffff;
    }

    /**
     * An enum shim for broadcast message names.
     * @param arg message enum value, eg: 0
     */
    //% blockId=msg_enum_shim
    //% block="$arg"
    //% shim=ENUM_GET
    //% blockHidden=true
    //% enumName=Messages
    //% enumMemberName=message
    //% enumPromptHint="e.g. Move, Turn, ..."
    //% enumInitialMembers=message1
    //% enumIsHash=true
    export function __messageShim(arg: number) {
        // This function should do nothing, but must take in a single
        // argument of type number and return a number value.
        return arg;
    }

    /**
     * Register code to run when a message is received.
     * @param message message ID to listen for, eg: 0
     * @param body code to run when the message is received
     */
    //% blockId=broadcast_on_received
    //% block="on $message|received"
    //% message.shadow=msg_enum_shim
    //% help=broadcast/on-message-received
    export function onMessageReceived(message: number, body: () => void) {
        const messageid = normalizeId(message);
        control.onEvent(broadcastEventId, messageid, function () {
            body();
            control.raiseEvent(broadcastDoneEventId, messageid);
        });
    }

    /**
     * Sends a message to activate code.
     * @param message message ID to send, eg: 0
     */
    //% blockId=broadcast_send
    //% block="send $message"
    //% message.shadow=msg_enum_shim
    //% help=broadcast/send-message
    export function sendMessage(message: number) {
        const messageid = normalizeId(message);
        control.raiseEvent(broadcastEventId, messageid);
    }

    /**
     * Sends a message and pauses until the handler finishes.
     * @param message message ID to send, eg: 0
     */
    //% blockId=broadcast_send_pause
    //% block="send $message|and pause"
    //% message.shadow=msg_enum_shim
    //% help=broadcast/send-message-and-pause
    export function sendMessageAndPause(message: number) {
        const messageid = normalizeId(message);
        control.raiseEvent(broadcastEventId, messageid);
        control.waitForEvent(broadcastDoneEventId, messageid);
    }
}