#include "pxt.h"

#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/stat.h>
#include <sys/sysmacros.h>
#include <sys/types.h>
#include <unistd.h>

// ──────────────────────────────────────────────────────────────────────────────
// Userspace USB Host Serial driver for EV3 (usbfs: /dev/bus/usb or /proc/bus/usb)
//
// Stock LEGO EV3 Linux (kernel 2.6.33) lacks cdc-acm / cp210x / ch341 kernel
// modules. This driver talks directly to USB devices via Linux usbfs ioctls
// on the EV3 USB-A Host port, supporting:
//   - USB CDC ACM (OpenMV Cam, Arduino native USB, RP2040, STM32 VCP, ESP32-S2/S3)
//   - Silicon Labs CP210x (HuskyLens / ESP32 boards)
//   - WCH CH340 / CH341 (HuskyLens / Arduino clones)
//   - FTDI FT232 / FT2232
// ──────────────────────────────────────────────────────────────────────────────

namespace {

// Linux 32-bit ARM usbfs ABI (linux/usbdevice_fs.h)
struct UsbDevFsCtrlTransfer {
    uint8_t bRequestType;
    uint8_t bRequest;
    uint16_t wValue;
    uint16_t wIndex;
    uint16_t wLength;
    uint32_t timeout;
    void *data;
};

struct UsbDevFsBulkTransfer {
    unsigned int ep;
    unsigned int len;
    unsigned int timeout;
    void *data;
};

struct UsbDevFsGetDriver {
    unsigned int interface;
    char driver[256];
};

struct UsbDevFsIoctl {
    int ifno;
    int ioctl_code;
    void *data;
};

#define EV3_USBDEVFS_CONTROL _IOWR('U', 0, UsbDevFsCtrlTransfer)
#define EV3_USBDEVFS_BULK _IOWR('U', 2, UsbDevFsBulkTransfer)
#define EV3_USBDEVFS_GETDRIVER _IOW('U', 8, UsbDevFsGetDriver)
#define EV3_USBDEVFS_CLAIMINTERFACE _IOR('U', 15, unsigned int)
#define EV3_USBDEVFS_RELEASEINTERFACE _IOR('U', 16, unsigned int)
#define EV3_USBDEVFS_IOCTL _IOWR('U', 18, UsbDevFsIoctl)
#define EV3_USBDEVFS_CLEAR_HALT _IOR('U', 21, unsigned int)
#define EV3_USBDEVFS_DISCONNECT _IO('U', 22)

// USB descriptor constants
#define USB_DESC_DEVICE 0x01
#define USB_DESC_CONFIG 0x02
#define USB_DESC_INTERFACE 0x04
#define USB_DESC_ENDPOINT 0x05
#define USB_DESC_CS_INTERFACE 0x24

#define USB_CLASS_COMM 0x02
#define USB_CDC_SUBCLASS_ACM 0x02
#define USB_CLASS_CDC_DATA 0x0A
#define USB_CLASS_HUB 0x09

#define USB_EP_TYPE_MASK 0x03
#define USB_EP_TYPE_BULK 0x02
#define USB_EP_DIR_IN 0x80

// CDC ACM requests
#define CDC_SET_LINE_CODING 0x20
#define CDC_SET_CONTROL_LINE_STATE 0x22

// Status enum — must match UsbSerialStatus in usbserial.ts
#define USB_STATUS_DISCONNECTED 0
#define USB_STATUS_SEARCHING 1
#define USB_STATUS_CONNECTED 2
#define USB_STATUS_ERROR 3

// Internal chip/protocol identifiers (kept out of enum so PXT does not export them to enums.d.ts)
typedef int UsbChipType;
#define CHIP_NONE 0
#define CHIP_CDC_ACM 1
#define CHIP_CP210X 2
#define CHIP_CH340 3
#define CHIP_FTDI 4

struct UsbCandidate {
    char path[128];
    bool useMknod;
    unsigned int minorNum;
    uint16_t vid;
    uint16_t pid;
    UsbChipType chip;
    int ctrlIf;
    int dataIf;
    uint8_t epIn;
    uint8_t epOut;
    uint16_t epInMaxPkt;
};

#define RX_RING_SIZE 8192

static pthread_mutex_t usbMutex = PTHREAD_MUTEX_INITIALIZER;
static pthread_mutex_t rxMutex = PTHREAD_MUTEX_INITIALIZER;

static int usbFd = -1;
static UsbChipType activeChip = CHIP_NONE;
static int activeCtrlIf = -1;
static int activeDataIf = -1;
static uint8_t activeEpIn = 0;
static uint8_t activeEpOut = 0;
static uint16_t activeEpInMaxPkt = 64;
static uint32_t activeBaud = 115200;

static volatile int currentStatus = USB_STATUS_DISCONNECTED;
static char lastInfo[192] = "disconnected";

static volatile bool rxThreadRunning = false;
static bool rxThreadJoined = true;
static pthread_t rxThreadId;
static bool managerStarted = false;
static volatile bool autoConnectEnabled = true;

static uint8_t rxRing[RX_RING_SIZE];
static int rxHead = 0; // write index
static int rxTail = 0; // read index
static int rxCount = 0;

#define MAX_DELIM_HANDLERS 16

struct DelimHandler {
    uint8_t ch;
    int eventSrc;
};

static DelimHandler delimHandlers[MAX_DELIM_HANDLERS];
static int delimHandlerCount = 0;

// Update driver connection status and diagnostic string (for deviceInfo and DMESG).
static void setInfo(int status, const char *fmt, ...) {
    currentStatus = status;
    va_list args;
    va_start(args, fmt);
    vsnprintf(lastInfo, sizeof(lastInfo), fmt, args);
    va_end(args);
    DMESG("USB-SERIAL: %s", lastInfo);
}

// Match known USB-UART bridge VID/PID pairs (CP210x, CH340/CH341, FTDI).
static bool isKnownVendorChip(uint16_t vid, uint16_t pid, UsbChipType &chipOut) {
    if (vid == 0x10C4 && (pid == 0xEA60 || pid == 0xEA61 || pid == 0xEA70 || pid == 0xEA71)) {
        chipOut = CHIP_CP210X;
        return true;
    }
    if (vid == 0x1A86 && (pid == 0x7523 || pid == 0x5523 || pid == 0x7522 || pid == 0x5512)) {
        chipOut = CHIP_CH340;
        return true;
    }
    if (vid == 0x0403 && (pid == 0x6001 || pid == 0x6010 || pid == 0x6011 || pid == 0x6014 || pid == 0x6015)) {
        chipOut = CHIP_FTDI;
        return true;
    }
    return false;
}

// Return short human-readable chip/protocol label for diagnostics.
static const char *chipName(UsbChipType chip) {
    switch (chip) {
        case CHIP_CDC_ACM: return "CDC-ACM";
        case CHIP_CP210X: return "CP210x";
        case CHIP_CH340: return "CH340";
        case CHIP_FTDI: return "FTDI";
        default: return "Unknown";
    }
}

// Execute a synchronous USB control transfer (EP0) via usbfs ioctl.
static int ctrlTransfer(int fd, uint8_t reqType, uint8_t req, uint16_t val, uint16_t idx, void *data, uint16_t len, uint32_t timeoutMs = 1000) {
    UsbDevFsCtrlTransfer ctrl = {};
    ctrl.bRequestType = reqType;
    ctrl.bRequest = req;
    ctrl.wValue = val;
    ctrl.wIndex = idx;
    ctrl.wLength = len;
    ctrl.timeout = timeoutMs;
    ctrl.data = data;
    return ioctl(fd, EV3_USBDEVFS_CONTROL, &ctrl);
}

// Execute a synchronous USB Bulk IN/OUT transfer, clearing endpoint stall on EPIPE.
static int bulkTransfer(int fd, uint8_t ep, void *data, unsigned int len, unsigned int timeoutMs) {
    UsbDevFsBulkTransfer bulk = {};
    bulk.ep = ep;
    bulk.len = len;
    bulk.timeout = timeoutMs;
    bulk.data = data;
    int rc = ioctl(fd, EV3_USBDEVFS_BULK, &bulk);
    if (rc < 0 && errno == EPIPE) {
        unsigned int epArg = ep;
        ioctl(fd, EV3_USBDEVFS_CLEAR_HALT, &epArg);
        rc = ioctl(fd, EV3_USBDEVFS_BULK, &bulk);
    }
    return rc;
}

// Detach any bound kernel driver on ifNum and claim the interface for userspace I/O.
static bool claimInterface(int fd, int ifNum) {
    if (ifNum < 0) return false;

    UsbDevFsGetDriver gd = {};
    gd.interface = (unsigned int)ifNum;
    if (ioctl(fd, EV3_USBDEVFS_GETDRIVER, &gd) == 0) {
        DMESG("USB-SERIAL: detaching driver '%s' from if %d", gd.driver, ifNum);
        UsbDevFsIoctl cmd = {};
        cmd.ifno = ifNum;
        cmd.ioctl_code = (int)EV3_USBDEVFS_DISCONNECT;
        cmd.data = NULL;
        ioctl(fd, EV3_USBDEVFS_IOCTL, &cmd);
    }

    unsigned int iface = (unsigned int)ifNum;
    if (ioctl(fd, EV3_USBDEVFS_CLAIMINTERFACE, &iface) < 0) {
        DMESG("USB-SERIAL: claim if %d failed errno=%d", ifNum, errno);
        return false;
    }
    return true;
}

// Release previously claimed control and data interfaces (caller must hold usbMutex).
static void releaseInterfacesLocked() {
    if (usbFd < 0) return;
    if (activeDataIf >= 0) {
        unsigned int iface = (unsigned int)activeDataIf;
        ioctl(usbFd, EV3_USBDEVFS_RELEASEINTERFACE, &iface);
    }
    if (activeCtrlIf >= 0 && activeCtrlIf != activeDataIf) {
        unsigned int iface = (unsigned int)activeCtrlIf;
        ioctl(usbFd, EV3_USBDEVFS_RELEASEINTERFACE, &iface);
    }
}

// Parse USB Device + Configuration descriptors read from usbfs fd.
static bool parseDescriptors(const uint8_t *buf, int len, UsbCandidate &out) {
    if (len < 18 + 9) return false;
    if (buf[1] != USB_DESC_DEVICE) return false;

    uint8_t devClass = buf[4];
    uint16_t vid = (uint16_t)(buf[8] | (buf[9] << 8));
    uint16_t pid = (uint16_t)(buf[10] | (buf[11] << 8));

    // Skip hubs (e.g. Linux Foundation root hub 1d6b:0001)
    if (devClass == USB_CLASS_HUB || vid == 0x1D6B) return false;

    if (buf[18 + 1] != USB_DESC_CONFIG) return false;
    uint16_t cfgTotal = (uint16_t)(buf[18 + 2] | (buf[18 + 3] << 8));
    int end = 18 + cfgTotal;
    if (end > len) end = len;

    UsbChipType vendorChip = CHIP_NONE;
    bool isVendor = isKnownVendorChip(vid, pid, vendorChip);

    int cdcCtrlIf = -1;
    int cdcUnionDataIf = -1;
    int cdcDataIf = -1;
    uint8_t cdcEpIn = 0, cdcEpOut = 0;
    uint16_t cdcInMax = 64;

    int vendIf = -1;
    uint8_t vendEpIn = 0, vendEpOut = 0;
    uint16_t vendInMax = 64;

    int curIf = -1;
    int curAlt = 0;
    uint8_t curClass = 0;
    uint8_t curSubClass = 0;

    int pos = 18;
    while (pos + 2 <= end) {
        uint8_t dLen = buf[pos];
        uint8_t dType = buf[pos + 1];
        if (dLen < 2 || pos + dLen > end) break;

        if (dType == USB_DESC_INTERFACE && dLen >= 9) {
            curIf = buf[pos + 2];
            curAlt = buf[pos + 3];
            curClass = buf[pos + 5];
            curSubClass = buf[pos + 6];

            if (curAlt == 0) {
                if (curClass == USB_CLASS_COMM && curSubClass == USB_CDC_SUBCLASS_ACM && cdcCtrlIf < 0) {
                    cdcCtrlIf = curIf;
                } else if (curClass == USB_CLASS_CDC_DATA) {
                    if (cdcUnionDataIf < 0 || curIf == cdcUnionDataIf) {
                        if (cdcDataIf < 0 || curIf == cdcUnionDataIf) {
                            cdcDataIf = curIf;
                            cdcEpIn = 0;
                            cdcEpOut = 0;
                        }
                    }
                } else if (isVendor && vendIf < 0) {
                    vendIf = curIf;
                }
            }
        } else if (dType == USB_DESC_CS_INTERFACE && curAlt == 0 && curClass == USB_CLASS_COMM && dLen >= 5) {
            // Union Functional Descriptor (subtype 0x06): [3]=masterIf, [4]=slaveIf0
            if (buf[pos + 2] == 0x06 && buf[pos + 3] == cdcCtrlIf) {
                cdcUnionDataIf = buf[pos + 4];
            }
        } else if (dType == USB_DESC_ENDPOINT && curAlt == 0 && dLen >= 7) {
            uint8_t epAddr = buf[pos + 2];
            uint8_t epAttr = buf[pos + 3] & USB_EP_TYPE_MASK;
            uint16_t maxPkt = (uint16_t)(buf[pos + 4] | ((buf[pos + 5] & 0x07) << 8));
            if (maxPkt < 8) maxPkt = 64;
            if (maxPkt > 512) maxPkt = 512;

            if (epAttr == USB_EP_TYPE_BULK) {
                if (curClass == USB_CLASS_CDC_DATA && curIf == cdcDataIf) {
                    if (epAddr & USB_EP_DIR_IN) {
                        if (!cdcEpIn) { cdcEpIn = epAddr; cdcInMax = maxPkt; }
                    } else {
                        if (!cdcEpOut) { cdcEpOut = epAddr; }
                    }
                } else if (isVendor && curIf == vendIf) {
                    if (epAddr & USB_EP_DIR_IN) {
                        if (!vendEpIn) { vendEpIn = epAddr; vendInMax = maxPkt; }
                    } else {
                        if (!vendEpOut) { vendEpOut = epAddr; }
                    }
                }
            }
        }

        pos += dLen;
    }

    out.vid = vid;
    out.pid = pid;

    if (cdcDataIf >= 0 && cdcEpIn && cdcEpOut) {
        out.chip = CHIP_CDC_ACM;
        out.ctrlIf = cdcCtrlIf >= 0 ? cdcCtrlIf : cdcDataIf;
        out.dataIf = cdcDataIf;
        out.epIn = cdcEpIn;
        out.epOut = cdcEpOut;
        out.epInMaxPkt = cdcInMax;
        return true;
    }

    if (isVendor && vendIf >= 0 && vendEpIn && vendEpOut) {
        out.chip = vendorChip;
        out.ctrlIf = vendIf;
        out.dataIf = vendIf;
        out.epIn = vendEpIn;
        out.epOut = vendEpOut;
        out.epInMaxPkt = vendInMax;
        return true;
    }

    return false;
}

// Open a usbfs device node directly and check if its descriptors match a supported serial device.
static bool probeDeviceNode(const char *path, UsbCandidate &out) {
    int fd = open(path, O_RDWR);
    if (fd < 0) return false;

    uint8_t desc[2048];
    int n = read(fd, desc, sizeof(desc));
    close(fd);
    if (n <= 0) return false;

    if (parseDescriptors(desc, n, out)) {
        out.useMknod = false;
        out.minorNum = 0;
        strncpy(out.path, path, sizeof(out.path) - 1);
        out.path[sizeof(out.path) - 1] = 0;
        return true;
    }
    return false;
}

// Create a temporary char device node (USB major 189) when /dev/bus/usb and usbfs are absent, open it, and immediately unlink the path.
static int openMknodDevice(unsigned int minorNum) {
    static const char *const tmpNodes[] = {
        "/mnt/ramdisk/.usbserial_dev",
        "/tmp/.usbserial_dev",
        "/dev/.usbserial_dev"
    };
    dev_t devId = makedev(189, minorNum);
    for (int i = 0; i < 3; i++) {
        const char *node = tmpNodes[i];
        ::unlink(node);
        if (mknod(node, S_IFCHR | 0600, devId) == 0) {
            int fd = open(node, O_RDWR);
            int savedErr = errno;
            ::unlink(node);
            if (fd >= 0) return fd;
            errno = savedErr;
        }
    }
    return -1;
}

// Read a decimal integer attribute (e.g. busnum, devnum) from a sysfs USB device directory.
static bool readSysfsInt(const char *devDir, const char *attr, int &valOut) {
    char p[192];
    snprintf(p, sizeof(p), "%s/%s", devDir, attr);
    FILE *f = fopen(p, "r");
    if (!f) return false;
    int v = 0;
    bool ok = (fscanf(f, "%d", &v) == 1);
    fclose(f);
    if (ok) valOut = v;
    return ok;
}

// Read a binary sysfs attribute (e.g. descriptors) into buf; returns bytes read or -1.
static int readSysfsFile(const char *devDir, const char *attr, uint8_t *buf, int bufSize) {
    char p[192];
    snprintf(p, sizeof(p), "%s/%s", devDir, attr);
    int fd = open(p, O_RDONLY);
    if (fd < 0) return -1;
    int n = read(fd, buf, bufSize);
    close(fd);
    return n;
}

// Fallback scanner for /sys/bus/usb/devices when neither /dev/bus/usb nor /proc/bus/usb exists.
static bool scanSysfsDevices(UsbCandidate &out, bool &foundSysfs) {
    DIR *dir = opendir("/sys/bus/usb/devices");
    if (!dir) return false;
    foundSysfs = true;

    struct dirent *ent;
    while ((ent = readdir(dir)) != NULL) {
        if (ent->d_name[0] == '.') continue;
        // Skip interface entries like "1-1:1.0"
        if (strchr(ent->d_name, ':') != NULL) continue;

        char devDir[160];
        snprintf(devDir, sizeof(devDir), "/sys/bus/usb/devices/%s", ent->d_name);

        int busnum = 0, devnum = 0;
        if (!readSysfsInt(devDir, "busnum", busnum) || !readSysfsInt(devDir, "devnum", devnum)) {
            continue;
        }
        if (busnum < 1 || devnum < 1) continue;
        unsigned int minorNum = (unsigned int)(((busnum - 1) * 128) + (devnum - 1));

        uint8_t desc[2048];
        int n = readSysfsFile(devDir, "descriptors", desc, sizeof(desc));
        if (n <= 0) {
            int fd = openMknodDevice(minorNum);
            if (fd >= 0) {
                n = read(fd, desc, sizeof(desc));
                close(fd);
            }
        }

        if (n > 0 && parseDescriptors(desc, n, out)) {
            out.useMknod = true;
            out.minorNum = minorNum;
            snprintf(out.path, sizeof(out.path), "sysfs:%s(%d:%d)", ent->d_name, busnum, devnum);
            closedir(dir);
            return true;
        }
    }
    closedir(dir);
    return false;
}

// Recursively scan /dev/bus/usb or /proc/bus/usb bus/device directories.
static bool scanBusTree(const char *root, UsbCandidate &out, bool &foundAnyBusDir) {
    DIR *busDir = opendir(root);
    if (!busDir) return false;
    foundAnyBusDir = true;

    struct dirent *busEnt;
    while ((busEnt = readdir(busDir)) != NULL) {
        if (busEnt->d_name[0] == '.') continue;
        char busPath[128];
        snprintf(busPath, sizeof(busPath), "%s/%s", root, busEnt->d_name);

        DIR *devDir = opendir(busPath);
        if (!devDir) continue;

        struct dirent *devEnt;
        while ((devEnt = readdir(devDir)) != NULL) {
            if (devEnt->d_name[0] == '.') continue;
            char devPath[128];
            snprintf(devPath, sizeof(devPath), "%s/%s", busPath, devEnt->d_name);
            if (probeDeviceNode(devPath, out)) {
                closedir(devDir);
                closedir(busDir);
                return true;
            }
        }
        closedir(devDir);
    }
    closedir(busDir);
    return false;
}

// Scan legacy flat /dev/usbdevB.D device nodes.
static bool scanFlatUsbDevs(UsbCandidate &out) {
    DIR *dir = opendir("/dev");
    if (!dir) return false;
    struct dirent *ent;
    while ((ent = readdir(dir)) != NULL) {
        if (strncmp(ent->d_name, "usbdev", 6) != 0) continue;
        char path[128];
        snprintf(path, sizeof(path), "/dev/%s", ent->d_name);
        if (probeDeviceNode(path, out)) {
            closedir(dir);
            return true;
        }
    }
    closedir(dir);
    return false;
}

// Locate the first supported USB Serial device across usbfs, devtmpfs, or sysfs.
static bool findUsbSerialDevice(UsbCandidate &out, bool &usbfsPresent) {
    usbfsPresent = false;
    if (scanBusTree("/dev/bus/usb", out, usbfsPresent)) return true;
    if (scanBusTree("/proc/bus/usb", out, usbfsPresent)) return true;
    if (scanFlatUsbDevs(out)) {
        usbfsPresent = true;
        return true;
    }
    if (scanSysfsDevices(out, usbfsPresent)) return true;
    return false;
}

// Encode a 32-bit unsigned integer in little-endian byte order.
static void packU32LE(uint8_t *dst, uint32_t v) {
    dst[0] = (uint8_t)(v & 0xFF);
    dst[1] = (uint8_t)((v >> 8) & 0xFF);
    dst[2] = (uint8_t)((v >> 16) & 0xFF);
    dst[3] = (uint8_t)((v >> 24) & 0xFF);
}

// Initialize baud rate, 8N1 framing, and DTR/RTS handshake lines for the active chip type.
static bool configureLineLocked(uint32_t baud) {
    if (usbFd < 0) return false;
    if (baud < 300) baud = 300;
    if (baud > 3000000) baud = 3000000;

    if (activeChip == CHIP_CDC_ACM) {
        uint8_t lineCoding[7];
        packU32LE(lineCoding, baud);
        lineCoding[4] = 0; // 1 stop bit
        lineCoding[5] = 0; // no parity
        lineCoding[6] = 8; // 8 data bits
        int rc = ctrlTransfer(usbFd, 0x21, CDC_SET_LINE_CODING, 0, (uint16_t)activeCtrlIf, lineCoding, 7);
        if (rc < 0 && errno != EPIPE) {
            DMESG("USB-SERIAL: CDC SET_LINE_CODING errno=%d", errno);
        }
        // Assert DTR (bit 0) + RTS (bit 1) — required by OpenMV USB_VCP / Arduino / Pico
        rc = ctrlTransfer(usbFd, 0x21, CDC_SET_CONTROL_LINE_STATE, 0x0003, (uint16_t)activeCtrlIf, NULL, 0);
        if (rc < 0 && errno != EPIPE) {
            DMESG("USB-SERIAL: CDC SET_CONTROL_LINE_STATE errno=%d", errno);
            return false;
        }
        return true;
    }

    if (activeChip == CHIP_CP210X) {
        if (ctrlTransfer(usbFd, 0x41, 0x00, 1, (uint16_t)activeDataIf, NULL, 0) < 0) return false;
        uint8_t baudBuf[4];
        packU32LE(baudBuf, baud);
        if (ctrlTransfer(usbFd, 0x41, 0x1E, 0, (uint16_t)activeDataIf, baudBuf, 4) < 0) return false;
        ctrlTransfer(usbFd, 0x41, 0x03, 0x0800, (uint16_t)activeDataIf, NULL, 0); // 8N1
        ctrlTransfer(usbFd, 0x41, 0x07, 0x0303, (uint16_t)activeDataIf, NULL, 0); // DTR + RTS
        return true;
    }

    if (activeChip == CHIP_CH340) {
        uint8_t ver[2] = {};
        ctrlTransfer(usbFd, 0xC0, 0x5F, 0, 0, ver, 2);
        ctrlTransfer(usbFd, 0x40, 0xA1, 0, 0, NULL, 0);

        uint32_t factor = 1532620800U / baud;
        uint8_t divisor = 3;
        while (factor > 0xFFF0 && divisor > 0) {
            factor >>= 3;
            divisor--;
        }
        if (factor > 0xFFF0) return false;
        factor = 0x10000U - factor;
        uint16_t regA = (uint16_t)((factor & 0xFF00) | divisor | 0x80);
        uint16_t regB = (uint16_t)(factor & 0x00FF);

        if (ctrlTransfer(usbFd, 0x40, 0x9A, 0x1312, regA, NULL, 0) < 0) return false;
        ctrlTransfer(usbFd, 0x40, 0x9A, 0x0F2C, regB, NULL, 0);
        ctrlTransfer(usbFd, 0x40, 0x9A, 0x2518, 0x00C3, NULL, 0); // 8N1 LCR
        ctrlTransfer(usbFd, 0x40, 0xA4, (uint16_t)~(0x20 | 0x40), 0, NULL, 0); // DTR + RTS
        return true;
    }

    if (activeChip == CHIP_FTDI) {
        uint16_t idx = (uint16_t)(activeDataIf + 1);
        if (ctrlTransfer(usbFd, 0x40, 0x00, 0x0000, idx, NULL, 0) < 0) return false; // reset
        ctrlTransfer(usbFd, 0x40, 0x04, 0x0008, idx, NULL, 0); // 8N1

        static const uint8_t fracCode[8] = {0, 3, 2, 4, 1, 5, 6, 7};
        uint32_t div8 = (3000000U * 8U + baud / 2U) / baud;
        uint32_t integer = div8 >> 3;
        uint8_t frac = fracCode[div8 & 7];
        uint16_t val = (uint16_t)((integer & 0x3FFF) | ((uint16_t)(frac & 3) << 14));
        uint16_t divIdx = (uint16_t)((frac >> 2) | (idx & 0xFF00));
        if (ctrlTransfer(usbFd, 0x40, 0x03, val, divIdx, NULL, 0) < 0) return false;
        ctrlTransfer(usbFd, 0x40, 0x01, 0x0303, idx, NULL, 0); // DTR + RTS
        return true;
    }

    return false;
}

// Append incoming RX bytes to the ring buffer and record any triggered delimiter event sources.
static void pushRxBytes(const uint8_t *data, int len, int *eventsOut, int &eventCountOut, int maxEvents) {
    if (len <= 0) return;

    pthread_mutex_lock(&rxMutex);
    for (int i = 0; i < len; i++) {
        uint8_t b = data[i];
        if (rxCount == RX_RING_SIZE) {
            // Drop oldest byte to preserve newest telemetry
            rxTail = (rxTail + 1) % RX_RING_SIZE;
            rxCount--;
        }
        rxRing[rxHead] = b;
        rxHead = (rxHead + 1) % RX_RING_SIZE;
        rxCount++;

        for (int j = 0; j < delimHandlerCount; j++) {
            if (delimHandlers[j].ch == b && eventCountOut < maxEvents) {
                eventsOut[eventCountOut++] = delimHandlers[j].eventSrc;
            }
        }
    }
    pthread_mutex_unlock(&rxMutex);
}

// Background Bulk IN reader thread: buffers incoming bytes, raises delimiter events, and handles unplug.
static void *rxThreadProc(void *) {
    uint8_t buf[512];
    int eventsToRaise[64];
    int errStreak = 0;

    while (rxThreadRunning) {
        int fd = usbFd;
        uint8_t ep = activeEpIn;
        uint16_t maxPkt = activeEpInMaxPkt;
        UsbChipType chip = activeChip;
        if (fd < 0 || !ep) break;

        if (maxPkt > sizeof(buf)) maxPkt = sizeof(buf);
        int n = bulkTransfer(fd, ep, buf, maxPkt, 50);

        if (!rxThreadRunning) break;

        if (n > 0) {
            errStreak = 0;
            int numEvents = 0;
            if (chip == CHIP_FTDI) {
                // FTDI prepends 2 modem status bytes to each 64-byte packet
                int off = 0;
                while (off < n) {
                    int pktLen = n - off;
                    if (pktLen > 64) pktLen = 64;
                    if (pktLen > 2) {
                        pushRxBytes(buf + off + 2, pktLen - 2, eventsToRaise, numEvents, 64);
                    }
                    off += pktLen;
                }
            } else {
                pushRxBytes(buf, n, eventsToRaise, numEvents, 64);
            }

            for (int k = 0; k < numEvents; k++) {
                pxt::raiseEvent(eventsToRaise[k], 1);
            }
        } else if (n < 0) {
            int e = errno;
            if (e == ETIMEDOUT || e == EAGAIN || e == EINTR) {
                errStreak = 0;
                continue;
            }
            if (e == ENODEV || e == ESHUTDOWN || e == ENOENT) {
                pthread_mutex_lock(&usbMutex);
                if (usbFd == fd) {
                    close(usbFd);
                    usbFd = -1;
                    activeChip = CHIP_NONE;
                    setInfo(USB_STATUS_DISCONNECTED, "unplugged");
                }
                pthread_mutex_unlock(&usbMutex);
                break;
            }
            errStreak++;
            if (errStreak >= 10) {
                pthread_mutex_lock(&usbMutex);
                if (usbFd == fd) {
                    releaseInterfacesLocked();
                    close(usbFd);
                    usbFd = -1;
                    activeChip = CHIP_NONE;
                    setInfo(USB_STATUS_ERROR, "rx err errno=%d", e);
                }
                pthread_mutex_unlock(&usbMutex);
                break;
            }
            pxt::sleep_core_us(20000);
        }
    }

    rxThreadRunning = false;
    return NULL;
}

// Signal the reader thread to exit and wait for it to finish (temporarily releasing usbMutex).
static void stopReaderLocked() {
    rxThreadRunning = false;
    if (!rxThreadJoined) {
        pthread_t tid = rxThreadId;
        pthread_mutex_unlock(&usbMutex);
        pthread_join(tid, NULL);
        pthread_mutex_lock(&usbMutex);
        rxThreadJoined = true;
    }
}

// Stop reader thread, release claimed interfaces, and close the USB device file descriptor.
static void disconnectLocked() {
    stopReaderLocked();
    if (usbFd >= 0) {
        releaseInterfacesLocked();
        close(usbFd);
        usbFd = -1;
    }
    activeChip = CHIP_NONE;
    activeCtrlIf = -1;
    activeDataIf = -1;
    activeEpIn = 0;
    activeEpOut = 0;
}

// Perform a single connection attempt: scan USB, claim interfaces, configure serial, and launch rxThreadProc.
static void tryConnectOnceLocked() {
    if (usbFd >= 0 && rxThreadRunning) return;

    disconnectLocked();
    setInfo(USB_STATUS_SEARCHING, "scanning usb");

    UsbCandidate cand = {};
    bool usbfsPresent = false;
    if (!findUsbSerialDevice(cand, usbfsPresent)) {
        if (!usbfsPresent) {
            setInfo(USB_STATUS_ERROR, "usbfs unavailable");
        } else {
            setInfo(USB_STATUS_DISCONNECTED, "no usb serial device");
        }
        return;
    }

    int fd = cand.useMknod ? openMknodDevice(cand.minorNum) : open(cand.path, O_RDWR);
    if (fd < 0) {
        setInfo(USB_STATUS_ERROR, "open %s errno=%d", cand.path, errno);
        return;
    }

    if (cand.ctrlIf != cand.dataIf) {
        claimInterface(fd, cand.ctrlIf);
    }
    if (!claimInterface(fd, cand.dataIf)) {
        int e = errno;
        close(fd);
        setInfo(USB_STATUS_ERROR, "claim if%d errno=%d", cand.dataIf, e);
        return;
    }

    usbFd = fd;
    activeChip = cand.chip;
    activeCtrlIf = cand.ctrlIf;
    activeDataIf = cand.dataIf;
    activeEpIn = cand.epIn;
    activeEpOut = cand.epOut;
    activeEpInMaxPkt = cand.epInMaxPkt;

    if (!configureLineLocked(activeBaud)) {
        int e = errno;
        disconnectLocked();
        setInfo(USB_STATUS_ERROR, "init %s errno=%d", chipName(cand.chip), e);
        return;
    }

    pthread_mutex_lock(&rxMutex);
    rxHead = 0;
    rxTail = 0;
    rxCount = 0;
    pthread_mutex_unlock(&rxMutex);

    rxThreadRunning = true;
    if (pthread_create(&rxThreadId, NULL, rxThreadProc, NULL) == 0) {
        rxThreadJoined = false;
    } else {
        rxThreadRunning = false;
        rxThreadJoined = true;
        disconnectLocked();
        setInfo(USB_STATUS_ERROR, "rx thread failed");
        return;
    }

    setInfo(USB_STATUS_CONNECTED, "%s %04x:%04x %s", chipName(cand.chip), cand.vid, cand.pid, cand.path);
}

// Background hot-plug supervisor thread: retries connection every 500 ms when enabled and disconnected.
static void *managerThreadProc(void *) {
    while (true) {
        pxt::sleep_core_us(500000);
        if (!autoConnectEnabled) continue;
        pthread_mutex_lock(&usbMutex);
        if (autoConnectEnabled && (usbFd < 0 || !rxThreadRunning)) {
            tryConnectOnceLocked();
        }
        pthread_mutex_unlock(&usbMutex);
    }
    return NULL;
}

// Launch the detached hot-plug manager thread once.
static void startManagerThreadLocked() {
    if (!managerStarted) {
        managerStarted = true;
        pthread_t tid;
        if (pthread_create(&tid, NULL, managerThreadProc, NULL) == 0) {
            pthread_detach(tid);
        }
    }
}

// Lazy-start USB connection and background hot-plug thread on first API use (unless paused by disconnect).
static void ensureStarted() {
    pthread_mutex_lock(&usbMutex);
    if (!managerStarted && autoConnectEnabled) {
        tryConnectOnceLocked();
        startManagerThreadLocked();
    }
    pthread_mutex_unlock(&usbMutex);
}

} // namespace

namespace usbSerial {

// Set baud rate, enable auto-reconnect, and connect immediately (or update baud if already open).
//%
void connect(int baudRate) {
    pthread_mutex_lock(&usbMutex);
    autoConnectEnabled = true;
    if (baudRate > 0) {
        activeBaud = (uint32_t)baudRate;
    }
    if (usbFd >= 0 && rxThreadRunning) {
        if (baudRate > 0) {
            configureLineLocked(activeBaud);
        }
    } else {
        tryConnectOnceLocked();
    }
    startManagerThreadLocked();
    pthread_mutex_unlock(&usbMutex);
}

// Pause background auto-reconnect and close the active USB Serial device.
//%
void disconnect() {
    pthread_mutex_lock(&usbMutex);
    autoConnectEnabled = false;
    disconnectLocked();
    setInfo(USB_STATUS_DISCONNECTED, "disconnected");
    pthread_mutex_unlock(&usbMutex);
}

// Return true when a USB Serial device is open and active.
//%
bool isConnected() {
    ensureStarted();
    pthread_mutex_lock(&usbMutex);
    bool ok = (usbFd >= 0 && currentStatus == USB_STATUS_CONNECTED);
    pthread_mutex_unlock(&usbMutex);
    return ok;
}

// Return the current UsbSerialStatus code.
//%
int status() {
    ensureStarted();
    return currentStatus;
}

// Return diagnostic status or VID:PID and device path of the last connection attempt.
//%
String deviceInfo() {
    ensureStarted();
    char infoCopy[sizeof(lastInfo)];
    pthread_mutex_lock(&usbMutex);
    strncpy(infoCopy, lastInfo, sizeof(infoCopy) - 1);
    infoCopy[sizeof(infoCopy) - 1] = 0;
    pthread_mutex_unlock(&usbMutex);
    return mkString(infoCopy, -1);
}

// Return the number of unread bytes currently buffered in rxRing.
//%
int available() {
    ensureStarted();
    pthread_mutex_lock(&rxMutex);
    int n = rxCount;
    pthread_mutex_unlock(&rxMutex);
    return n;
}

// Discard all unread bytes in the RX ring buffer.
//%
void clearBuffer() {
    pthread_mutex_lock(&rxMutex);
    rxHead = 0;
    rxTail = 0;
    rxCount = 0;
    pthread_mutex_unlock(&rxMutex);
}

// Return true if at least one newline-terminated line is waiting in rxRing.
//%
bool _hasLine() {
    pthread_mutex_lock(&rxMutex);
    bool found = false;
    for (int i = 0; i < rxCount; i++) {
        if (rxRing[(rxTail + i) % RX_RING_SIZE] == '\n') {
            found = true;
            break;
        }
    }
    pthread_mutex_unlock(&rxMutex);
    return found;
}

// Non-blocking read up to the first occurrence of delimiter (strips trailing \r for \n).
//%
String readUntil(String delimiter) {
    ensureStarted();
    char delim = '\n';
    if (delimiter && delimiter->getUTF8Size() > 0) {
        delim = delimiter->getUTF8Data()[0];
    }

    char tmp[RX_RING_SIZE];
    int outLen = -1;

    pthread_mutex_lock(&rxMutex);
    int matchIdx = -1;
    for (int i = 0; i < rxCount; i++) {
        if ((char)rxRing[(rxTail + i) % RX_RING_SIZE] == delim) {
            matchIdx = i;
            break;
        }
    }

    if (matchIdx >= 0) {
        outLen = matchIdx;
        for (int i = 0; i < matchIdx; i++) {
            tmp[i] = (char)rxRing[(rxTail + i) % RX_RING_SIZE];
        }
        // Consume delimiter too
        rxTail = (rxTail + matchIdx + 1) % RX_RING_SIZE;
        rxCount -= (matchIdx + 1);

        // Strip trailing \r for standard \r\n lines
        if (delim == '\n' && outLen > 0 && tmp[outLen - 1] == '\r') {
            outLen--;
        }
    }
    pthread_mutex_unlock(&rxMutex);

    if (outLen < 0) return mkString("", 0);
    return mkString(tmp, outLen);
}

// Read and consume all buffered bytes as a string.
//%
String readString() {
    ensureStarted();
    char tmp[RX_RING_SIZE];
    int n = 0;

    pthread_mutex_lock(&rxMutex);
    n = rxCount;
    for (int i = 0; i < n; i++) {
        tmp[i] = (char)rxRing[(rxTail + i) % RX_RING_SIZE];
    }
    rxTail = 0;
    rxHead = 0;
    rxCount = 0;
    pthread_mutex_unlock(&rxMutex);

    return mkString(tmp, n);
}

// Read and consume up to length bytes from rxRing as a Buffer (0 reads all available).
//%
Buffer readBuffer(int length) {
    ensureStarted();
    uint8_t tmp[RX_RING_SIZE];
    int n = 0;

    pthread_mutex_lock(&rxMutex);
    n = (length <= 0 || length > rxCount) ? rxCount : length;
    for (int i = 0; i < n; i++) {
        tmp[i] = rxRing[(rxTail + i) % RX_RING_SIZE];
    }
    rxTail = (rxTail + n) % RX_RING_SIZE;
    rxCount -= n;
    if (rxCount == 0) {
        rxTail = 0;
        rxHead = 0;
    }
    pthread_mutex_unlock(&rxMutex);

    return mkBuffer(tmp, n);
}

// Allocate or reuse a PXT event source ID triggered when delimiter byte arrives.
//%
int _registerDelimiterHandler(String delimiter) {
    ensureStarted();
    uint8_t ch = '\n';
    if (delimiter && delimiter->getUTF8Size() > 0) {
        ch = (uint8_t)delimiter->getUTF8Data()[0];
    }

    pthread_mutex_lock(&rxMutex);
    for (int i = 0; i < delimHandlerCount; i++) {
        if (delimHandlers[i].ch == ch) {
            int src = delimHandlers[i].eventSrc;
            pthread_mutex_unlock(&rxMutex);
            return src;
        }
    }
    if (delimHandlerCount >= MAX_DELIM_HANDLERS) {
        pthread_mutex_unlock(&rxMutex);
        return -1;
    }
    pthread_mutex_unlock(&rxMutex);

    int newSrc = pxt::allocateNotifyEvent();

    pthread_mutex_lock(&rxMutex);
    // Re-check after reacquiring lock
    for (int i = 0; i < delimHandlerCount; i++) {
        if (delimHandlers[i].ch == ch) {
            int src = delimHandlers[i].eventSrc;
            pthread_mutex_unlock(&rxMutex);
            return src;
        }
    }
    if (delimHandlerCount < MAX_DELIM_HANDLERS) {
        delimHandlers[delimHandlerCount].ch = ch;
        delimHandlers[delimHandlerCount].eventSrc = newSrc;
        delimHandlerCount++;
        pthread_mutex_unlock(&rxMutex);
        return newSrc;
    }
    pthread_mutex_unlock(&rxMutex);
    return -1;
}

// Send raw bytes over the active Bulk OUT endpoint in chunks up to 512 bytes.
static void writeBytes(const uint8_t *data, int len) {
    if (!data || len <= 0) return;
    ensureStarted();

    pthread_mutex_lock(&usbMutex);
    int fd = usbFd;
    uint8_t ep = activeEpOut;
    if (fd >= 0 && ep) {
        int off = 0;
        while (off < len) {
            int chunk = len - off;
            // Keep chunks reasonable for OHCI
            if (chunk > 512) chunk = 512;
            int rc = bulkTransfer(fd, ep, (void *)(data + off), (unsigned int)chunk, 1000);
            if (rc < 0) {
                DMESG("USB-SERIAL: write failed errno=%d", errno);
                break;
            }
            off += rc > 0 ? rc : chunk;
        }
    }
    pthread_mutex_unlock(&usbMutex);
}

// Send a UTF-8 string to the connected USB Serial device.
//%
void writeString(String text) {
    if (!text) return;
    int len = (int)text->getUTF8Size();
    if (len <= 0) return;
    writeBytes((const uint8_t *)text->getUTF8Data(), len);
}

// Send raw bytes from a Buffer to the connected USB Serial device.
//%
void writeBuffer(Buffer buf) {
    if (!buf) return;
    int len = (int)PXT_BUFFER_LENGTH(buf);
    if (len <= 0) return;
    writeBytes(PXT_BUFFER_DATA(buf), len);
}

} // namespace usbSerial
