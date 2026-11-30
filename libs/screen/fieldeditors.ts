namespace images {

    /**
     * An image.
     */
    //% blockId=screen_sprite_image
    //% block="%img"
    //% shim=TD_ID
    //% img.fieldEditor="sprite"
    //% img.fieldOptions.taggedTemplate="img"
    //% img.fieldOptions.decompileIndirectFixedInstances="true"
    //% img.fieldOptions.decompileArgumentAsString="true"
    //% img.fieldOptions.filter="!tile !dialog !background"
    //% img.fieldOptions.sizes="16,16;32,32;64,64;178,128"
    //% weight=100
    //% group="Create"
    //% duplicateShadowOnDrag
    //% help=images/sprite-image
    export function _spriteImage(img: Image): Image {
        return img;
    }

    /**
     * Create a new empty image.
     * @param width width of the image, eg: 178
     * @param height height of the image, eg: 128
     */
    //% blockId=image_create
    //% block="create image width $width height $height"
    //% weight=95
    //% group="Create"
    //% width.defl=178 height.defl=128
    //% help=images/create
    export function createImage(width: number = 178, height: number = 128): Image {
        return image.create(width, height);
    }

    /**
     * The brick screen image.
     */
    //% blockId=screen_image
    //% block="screen"
    //% blockHidden=true
    //% weight=95
    //% group="Screen"
    //% help=images/screen-image
    export function screenImage(): Image {
        return screen;
    }
}
