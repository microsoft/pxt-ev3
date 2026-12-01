//% fixedInstances decompileIndirectFixedInstances
declare interface Image {
    
    //% blockId=image_clone
    //% block="clone $picture"
    //% shim=ImageMethods::clone
    //% blockNamespace=images
    //% weight=85
    //% group="Create"
    //% picture.shadow=variables_get
    //% picture.defl=picture
    //% help=images/image/clone
    clone(): Image;

    //% blockId=image_flip_x
    //% block="flip $picture horizontally"
    //% shim=ImageMethods::flipX
    //% blockNamespace=images
    //% weight=60
    //% group="Transform"
    //% picture.shadow=variables_get
    //% picture.defl=picture
    //% help=images/image/flip-x
    flipX(): void;

    //% blockId=image_flip_y
    //% block="flip $picture vertically"
    //% shim=ImageMethods::flipY
    //% blockNamespace=images
    //% weight=55
    //% group="Transform"
    //% picture.shadow=variables_get
    //% picture.defl=picture
    //% help=images/image/flip-y
    flipY(): void;

    /**
     * Returns an image rotated by 90, 180, or -90 degrees.
     * @param deg rotation angle
     */
    //% blockId=image_rotated
    //% block="rotate $picture by $deg"
    //% helper=imageRotated
    //% blockNamespace=images
    //% weight=52
    //% group="Transform"
    //% picture.shadow=variables_get
    //% picture.defl=picture
    //% help=images/image/rotated
    rotated(deg: ImageRotation): Image;

    /**
     * Clear all pixels in image.
     */
    //% blockId=image_clear
    //% block="$picture clear"
    //% helper=imageClear
    //% blockNamespace=images
    //% weight=50
    //% group="Transform"
    //% picture.shadow=variables_get
    //% picture.defl=picture
    //% help=images/clear
    clear(): void;
}
