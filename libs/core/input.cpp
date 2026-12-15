#include "pxt.h"

#include <string.h>

namespace sensors {

/**
 *  Mark a sensor as used
 */
//%
void __sensorUsed(int port, int type) {
    // Pass
}

struct DirectI2cCtx {
    volatile uint32_t *revReg;
    volatile uint32_t *sclSet;
    volatile uint32_t *sclClr;
    volatile uint32_t *pin5In;
    volatile uint32_t *sdaDir;
    volatile uint32_t *sdaClr;
    volatile uint32_t *sdaIn;
    uint32_t sclMask;
    uint32_t pin5Mask;
    uint32_t sdaMask;
    uint32_t halfReads;
    uint32_t holdReads;
    uint32_t setupReads;
    uint32_t stretchReads;
};

static uint32_t s_i2cReadsPerUsX16 = 0;

static uint32_t i2cCalibrateReadsPerUsX16(volatile uint32_t *revReg) {
    if (s_i2cReadsPerUsX16 != 0) {
        return s_i2cReadsPerUsX16;
    }
    uint32_t bestUs = 0xFFFFFFFFu;
    const uint32_t kIters = 2048u;
    for (int trial = 0; trial < 5; trial++) {
        uint64_t t0 = current_time_us();
        for (uint32_t i = 0; i < kIters; i++) {
            (void)*revReg;
        }
        uint64_t dt = current_time_us() - t0;
        if (dt > 0 && dt < (uint64_t)bestUs) {
            bestUs = (uint32_t)dt;
        }
    }
    if (bestUs == 0xFFFFFFFFu || bestUs == 0u) {
        bestUs = 200u;
    }
    uint32_t rpuX16 = (kIters * 16u) / bestUs;
    if (rpuX16 < 16u) {
        rpuX16 = 16u;
    }
    if (rpuX16 > 16000u) {
        rpuX16 = 16000u;
    }
    s_i2cReadsPerUsX16 = rpuX16;
    return rpuX16;
}

static inline void i2cDelayReads(volatile uint32_t *revReg, uint32_t count) {
    while (count--) {
        (void)*revReg;
    }
}

static inline bool i2cSclHigh(const DirectI2cCtx *c) {
    *c->sclSet = c->sclMask;
    if ((*c->pin5In & c->pin5Mask) != 0u) {
        return true;
    }
    uint32_t guard = c->stretchReads;
    while (guard--) {
        if ((*c->pin5In & c->pin5Mask) != 0u) {
            return true;
        }
    }
    return false;
}

static inline void i2cSdaLow(const DirectI2cCtx *c) {
    *c->sdaClr = c->sdaMask;
    *c->sdaDir &= ~c->sdaMask;
}

static inline void i2cSdaHigh(const DirectI2cCtx *c) {
    *c->sdaDir |= c->sdaMask;
}

static inline bool i2cStart(const DirectI2cCtx *c) {
    i2cSdaHigh(c);
    i2cDelayReads(c->revReg, c->setupReads);
    if (!i2cSclHigh(c)) {
        return false;
    }
    i2cDelayReads(c->revReg, c->halfReads);
    i2cSdaLow(c);
    i2cDelayReads(c->revReg, c->halfReads);
    *c->sclClr = c->sclMask;
    return true;
}

static inline void i2cStop(const DirectI2cCtx *c) {
    i2cDelayReads(c->revReg, c->holdReads);
    i2cSdaLow(c);
    i2cDelayReads(c->revReg, c->setupReads);
    i2cSclHigh(c);
    i2cDelayReads(c->revReg, c->halfReads);
    i2cSdaHigh(c);
    i2cDelayReads(c->revReg, c->halfReads);
}

static inline void i2cRecover(const DirectI2cCtx *c) {
    i2cSdaHigh(c);
    if ((*c->sdaIn & c->sdaMask) != 0u) {
        i2cSclHigh(c);
        return;
    }
    for (int i = 0; i < 9; i++) {
        *c->sclClr = c->sclMask;
        i2cDelayReads(c->revReg, c->halfReads);
        if (!i2cSclHigh(c)) {
            break;
        }
        i2cDelayReads(c->revReg, c->halfReads);
        if ((*c->sdaIn & c->sdaMask) != 0u) {
            break;
        }
    }
    *c->sclClr = c->sclMask;
    i2cStop(c);
}

// Returns 1 on ACK, 0 on NACK, -3 on SCL clock-stretch timeout
static inline int i2cWriteByte(const DirectI2cCtx *c, uint8_t byteVal) {
    for (int bit = 7; bit >= 0; bit--) {
        i2cDelayReads(c->revReg, c->holdReads);
        if ((byteVal & (1u << bit)) != 0u) {
            i2cSdaHigh(c);
        } else {
            i2cSdaLow(c);
        }
        i2cDelayReads(c->revReg, c->setupReads);
        if (!i2cSclHigh(c)) {
            return -3;
        }
        i2cDelayReads(c->revReg, c->halfReads);
        *c->sclClr = c->sclMask;
    }
    // 9th clock: read slave ACK (SDA == 0)
    i2cDelayReads(c->revReg, c->holdReads);
    i2cSdaHigh(c);
    i2cDelayReads(c->revReg, c->setupReads);
    if (!i2cSclHigh(c)) {
        return -3;
    }
    i2cDelayReads(c->revReg, c->halfReads);
    int ack = ((*c->sdaIn & c->sdaMask) == 0u) ? 1 : 0;
    *c->sclClr = c->sclMask;
    return ack;
}

// Returns 0..255 on success, -3 on SCL clock-stretch timeout
static inline int i2cReadByte(const DirectI2cCtx *c, bool sendAck) {
    i2cDelayReads(c->revReg, c->holdReads);
    i2cSdaHigh(c);
    uint8_t val = 0u;
    for (int bit = 0; bit < 8; bit++) {
        i2cDelayReads(c->revReg, (bit == 0) ? c->setupReads : c->halfReads);
        if (!i2cSclHigh(c)) {
            return -3;
        }
        i2cDelayReads(c->revReg, c->halfReads);
        val = (uint8_t)((val << 1) | (((*c->sdaIn & c->sdaMask) != 0u) ? 1u : 0u));
        *c->sclClr = c->sclMask;
    }
    // 9th clock: send master ACK (0) or NACK (1)
    i2cDelayReads(c->revReg, c->holdReads);
    if (sendAck) {
        i2cSdaLow(c);
    } else {
        i2cSdaHigh(c);
    }
    i2cDelayReads(c->revReg, c->setupReads);
    if (!i2cSclHigh(c)) {
        i2cSdaHigh(c);
        return -3;
    }
    i2cDelayReads(c->revReg, c->halfReads);
    *c->sclClr = c->sclMask;
    i2cDelayReads(c->revReg, c->holdReads);
    i2cSdaHigh(c);
    return (int)val;
}

/**
 * Perform a native GPIO bit-banged I2C transfer directly over mmap'd AM1808 registers.
 * Uses 4 parameters (gpio, cfg, writeBuf, readBuf) to fit PXT ARM Thumb 4-register ABI.
 * cfg layout (11 x uint32_t = 44 bytes):
 *   [0] sclBankOff, [1] sclMask, [2] pin5BankOff, [3] pin5Mask,
 *   [4] sdaBankOff, [5] sdaMask, [6] halfTenthUs, [7] flags,
 *   [8] maxStretchUs, [9] addr7, [10] out: calibrated readsPerUs*16
 */
//%
int __directI2cTransfer(MMap *gpio, Buffer cfg, Buffer writeBuf, Buffer readBuf) {
    if (!gpio || !gpio->data || gpio->length < 0x100 || !cfg || cfg->length < 44) {
        return -1;
    }

    uint32_t w[11];
    memcpy(w, cfg->data, 44);
    int addr7 = (int)(w[9] & 0x7Fu);

    uint32_t sclBankOff = w[0];
    uint32_t pin5BankOff = w[2];
    uint32_t sdaBankOff = w[4];
    uint32_t maxOff = (uint32_t)(gpio->length - 0x14);
    if ((sclBankOff & 3u) || (pin5BankOff & 3u) || (sdaBankOff & 3u) ||
        sclBankOff > maxOff || pin5BankOff > maxOff || sdaBankOff > maxOff) {
        return -1;
    }

    uint32_t halfTenthUs = w[6];
    if (halfTenthUs < 10u) {
        halfTenthUs = 10u;
    }
    uint32_t flags = w[7];
    uint32_t maxStretchUs = w[8];
    if (maxStretchUs < 50u) {
        maxStretchUs = 2000u;
    }

    volatile uint32_t *revReg = (volatile uint32_t *)gpio->data;
    uint32_t rpuX16 = i2cCalibrateReadsPerUsX16(revReg);
    memcpy(cfg->data + 40, &rpuX16, 4);

    uint32_t halfReads = (halfTenthUs * rpuX16) / 160u;
    if (halfReads < 2u) {
        halfReads = 2u;
    }
    uint32_t holdReads = halfReads >> 2;
    if (holdReads < 2u) {
        holdReads = 2u;
    }
    if (holdReads >= halfReads) {
        holdReads = halfReads >> 1;
    }
    uint32_t setupReads = halfReads - holdReads;
    if (setupReads < 2u) {
        setupReads = 2u;
    }
    uint32_t stretchReads = (maxStretchUs * rpuX16) >> 4;
    if (stretchReads < 200u) {
        stretchReads = 200u;
    }

    DirectI2cCtx c;
    c.revReg = revReg;
    c.sclSet = (volatile uint32_t *)(gpio->data + sclBankOff + 0x08u);
    c.sclClr = (volatile uint32_t *)(gpio->data + sclBankOff + 0x0Cu);
    c.pin5In = (volatile uint32_t *)(gpio->data + pin5BankOff + 0x10u);
    c.sdaDir = (volatile uint32_t *)(gpio->data + sdaBankOff + 0x00u);
    c.sdaClr = (volatile uint32_t *)(gpio->data + sdaBankOff + 0x0Cu);
    c.sdaIn = (volatile uint32_t *)(gpio->data + sdaBankOff + 0x10u);
    c.sclMask = w[1];
    c.pin5Mask = w[3];
    c.sdaMask = w[5];
    c.halfReads = halfReads;
    c.holdReads = holdReads;
    c.setupReads = setupReads;
    c.stretchReads = stretchReads;

    if ((*c.sdaIn & c.sdaMask) == 0u) {
        i2cRecover(&c);
        if ((*c.sdaIn & c.sdaMask) == 0u) {
            return -2;
        }
    }

    int writeLen = writeBuf ? writeBuf->length : 0;
    int readLen = readBuf ? readBuf->length : 0;
    uint8_t addrW = (uint8_t)((addr7 << 1) & 0xFE);
    uint8_t addrR = (uint8_t)(addrW | 0x01);

    // Probe-only mode (flags bit 1): START + addrW + STOP
    if ((flags & 2u) != 0u) {
        if (!i2cStart(&c)) {
            i2cStop(&c);
            return -3;
        }
        int ack = i2cWriteByte(&c, addrW);
        i2cStop(&c);
        if (ack < 0) {
            return -3;
        }
        return (ack > 0) ? 0 : -4;
    }

    if (writeLen > 0) {
        if (!i2cStart(&c)) {
            i2cStop(&c);
            return -3;
        }
        int ack = i2cWriteByte(&c, addrW);
        if (ack <= 0) {
            i2cStop(&c);
            return (ack < 0) ? -3 : -4;
        }
        for (int i = 0; i < writeLen; i++) {
            ack = i2cWriteByte(&c, writeBuf->data[i]);
            if (ack <= 0) {
                i2cStop(&c);
                return (ack < 0) ? -3 : -4;
            }
        }
    }

    if (readLen > 0) {
        if (writeLen > 0) {
            if ((flags & 1u) != 0u) {
                // Separate STOP + microsecond gap before read phase (required by STM32 i2cio-firmware)
                i2cStop(&c);
                uint32_t gapUs = (flags >> 8) & 0xFFFFu;
                if (gapUs > 0u) {
                    i2cDelayReads(c.revReg, (gapUs * rpuX16) >> 4);
                }
            }
            if (!i2cStart(&c)) {
                i2cStop(&c);
                return -3;
            }
        } else {
            if (!i2cStart(&c)) {
                i2cStop(&c);
                return -3;
            }
        }

        int ack = i2cWriteByte(&c, addrR);
        if (ack <= 0) {
            i2cStop(&c);
            return (ack < 0) ? -3 : -5;
        }
        for (int i = 0; i < readLen; i++) {
            int b = i2cReadByte(&c, i < readLen - 1);
            if (b < 0) {
                i2cStop(&c);
                return -3;
            }
            readBuf->data[i] = (uint8_t)b;
        }
    }

    i2cStop(&c);
    return 0;
}

}
