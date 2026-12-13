/// <reference path="../node_modules/pxt-core/built/pxtlib.d.ts" />

/**
 * Applies target-version XML migrations when importing or upgrading Blockly workspaces.
 */
export function patchBlocks(pkgTargetVersion: string, dom: Element): void {
    if (!dom || !dom.ownerDocument) return;

    if (pxt.semver.strcmp(pkgTargetVersion || "0.0.0", "1.6.0") < 0) {
        // Variable motor port params: convert <field> into <value><shadow><field>
        /*
        <block type="motorRun">
            <field name="motor">motors.largeA</field>
        </block>

        converts to

        <block type="motorRun">
            <value name="motor">
                <shadow type="allMotorsPicker">
                    <field name="motor">motors.largeA</field>
                </shadow>
            </value>
        </block>
        */

        // MotorBase (universal motor methods -> allMotorsPicker)
        replaceFieldWithShadow(
            dom,
            [
                "outputMotorSetBrakeMode",
                "outputMotorSetPauseMode",
                "motorSetInverted",
                "motorSetBrakeSettleTime",
                "motorRun",
                "motorSchedule",
                "outputMotorsetRunRamp",
                "outputMotorSetRegulated",
                "motorPauseUntilRead",
            ],
            "motor",
            "allMotorsPicker",
            "motor"
        );
        replaceFieldWithShadow(dom, ["motorStop", "motorReset"], "motors", "allMotorsPicker", "motor");

        // Motor (single motor methods -> motorPicker)
        replaceFieldWithShadow(
            dom,
            ["motorSpeed", "motorAngle", "motorClearCount", "motorPauseUntilStall"],
            "motor",
            "motorPicker",
            "motor"
        );

        // SynchedMotorPair (motor pair methods -> motorPairPicker)
        replaceFieldWithShadow(dom, ["motorPairTank"], "motors", "motorPairPicker", "motors");
        replaceFieldWithShadow(dom, ["motorPairSteer"], "chassis", "motorPairPicker", "motors");
    }
}

function replaceFieldWithShadow(
    dom: Element,
    blockTypes: string[],
    fieldName: string,
    shadowType: string,
    shadowFieldName: string
): void {
    const selector = blockTypes.map(t => `block[type=${t}],shadow[type=${t}]`).join(",");
    pxt.U.toArray(dom.querySelectorAll(selector)).forEach(node => {
        const oldField = getField(node, fieldName);
        if (!oldField || getValue(node, fieldName)) return;

        const doc = node.ownerDocument;
        const ns = node.namespaceURI;

        const valueNode = ns ? doc.createElementNS(ns, "value") : doc.createElement("value");
        valueNode.setAttribute("name", fieldName);

        const shadowNode = ns ? doc.createElementNS(ns, "shadow") : doc.createElement("shadow");
        shadowNode.setAttribute("type", shadowType);

        const shadowFieldNode = ns ? doc.createElementNS(ns, "field") : doc.createElement("field");
        shadowFieldNode.setAttribute("name", shadowFieldName);
        shadowFieldNode.textContent = oldField.textContent;

        shadowNode.appendChild(shadowFieldNode);
        valueNode.appendChild(shadowNode);
        node.replaceChild(valueNode, oldField);
    });
}

function getField(parent: Element, name: string): Element | undefined {
    return getFieldOrValue(parent, name, true);
}

function getValue(parent: Element, name: string): Element | undefined {
    return getFieldOrValue(parent, name, false);
}

function getFieldOrValue(parent: Element, name: string, isField: boolean): Element | undefined {
    const nodeType = isField ? "field" : "value";
    for (let i = 0; i < parent.children.length; i++) {
        const child = parent.children.item(i);
        if (child && child.localName === nodeType && child.getAttribute("name") === name) {
            return child;
        }
    }
    return undefined;
}
