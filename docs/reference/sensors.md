# Sensors

# Color

```cards
sensors.color1.onColorDetected(ColorSensorColor.Blue, function () {})
sensors.color1.onLightDetected(LightIntensityMode.Reflected, Light.Dark, function () {})
sensors.color1.pauseUntilLightDetected(LightIntensityMode.Reflected, Light.Dark)
sensors.color1.pauseUntilColorDetected(ColorSensorColor.Blue)
sensors.color1.color();
sensors.color1.light(LightIntensityMode.Ambient)
sensors.color(ColorSensorColor.Blue)
```

## Touch

```cards
sensors.touch1.onEvent(ButtonEvent.Pressed, function () {})
sensors.touch1.pauseUntil(ButtonEvent.Pressed)
sensors.touch1.isPressed()
sensors.touch1.wasPressed()
```

## Gyro

```cards
sensors.gyro1.angle();
sensors.gyro1.rate();
sensors.gyro1.reset();
```

## Ultrasonic

```cards
sensors.ultrasonic4.onEvent(UltrasonicSensorEvent.ObjectDetected, function () {});
sensors.ultrasonic1.distance();
sensors.ultrasonic1.pauseUntil(UltrasonicSensorEvent.ObjectDetected);
```

## Infrared

```cards
sensors.infrared1.onEvent(null, function () {});
sensors.infrared1.pauseUntil(null);
sensors.infrared1.proximity();

```

## Infrared beacon button

```cards
sensors.remoteButtonCenter.onEvent(ButtonEvent.Pressed, function () {})
sensors.remoteButtonCenter.pauseUntil(ButtonEvent.Pressed);
sensors.remoteButtonCenter.isPressed()
sensors.remoteButtonCenter.wasPressed()
sensors.infrared1.setRemoteChannel(null)
```

## NXT Touch

```cards
sensors.nxtTouch1.isPressed()
sensors.nxtTouch1.wasPressed()
sensors.nxtTouch1.onEvent(ButtonEvent.Pressed, function () {})
sensors.nxtTouch1.pauseUntil(ButtonEvent.Pressed)
```

## NXT Light

```cards
sensors.nxtLight1.light(NXTLightIntensityMode.Reflected)
sensors.nxtLight1.setReflectedLightRange(3372, 445)
sensors.nxtLight1.setAmbientLightRange(3411, 633)
```

## NXT Sound

```cards
sensors.nxtSound1.soundLevel(NXTSoundSensorMode.DbA)
sensors.nxtSound1.soundLevelRaw(NXTSoundSensorMode.Db)
sensors.nxtSound1.setDbRange(4095, 0)
sensors.nxtSound1.setDbARange(4095, 0)
```

```package
nxt-touch-sensor
nxt-light-sensor
nxt-sound-sensor
```
