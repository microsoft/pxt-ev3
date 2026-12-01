//% fixedInstances decompileIndirectFixedInstances
declare interface Image {
    //% shim=ImageMethods::clone
    //% blockId=image_clone
    //% block="clone %picture=variables_get"
    //% weight=85
    //% group="Create"
    //% blockNamespace="images"
    //% picture.defl="picture"
    //% help=images/image/clone
    clone(): Image;

    //% shim=ImageMethods::flipX
    //% blockId=image_flip_x
    //% block="flip %picture=variables_get horizontally"
    //% weight=60
    //% group="Transform"
    //% blockNamespace="images"
    //% picture.defl="picture"
    //% help=images/image/flip-x
    flipX(): void;

    //% shim=ImageMethods::flipY
    //% blockId=image_flip_y
    //% block="flip %picture=variables_get vertically"
    //% weight=55
    //% group="Transform"
    //% blockNamespace="images"
    //% picture.defl="picture"
    //% help=images/image/flip-y
    flipY(): void;

    /**
     * Returns an image rotated by 90, 180, or -90 degrees.
     * @param deg rotation angle
     */
    //% helper=imageRotated
    //% blockId=image_rotated
    //% block="rotate %picture=variables_get by %deg"
    //% weight=52
    //% group="Transform"
    //% blockNamespace="images"
    //% picture.defl="picture"
    //% help=images/image/rotated
    rotated(deg: ImageRotation): Image;

    /**
     * Clear all pixels in image.
     */
    //% helper=imageClear
    //% blockId=image_clear
    //% block="%picture=variables_get clear"
    //% weight=50
    //% group="Transform"
    //% blockNamespace="images"
    //% picture.defl="picture"
    //% help=images/clear
    clear(): void;
}
