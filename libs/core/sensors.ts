namespace sensors {

    /**
     * Hysteresis state reported by ThresholdDetector relative to its low and high thresholds.
     */
    export enum ThresholdState {
        Normal = 1,
        High = 2,
        Low = 3,
    }

    /**
     * Tracks a numeric sensor reading against low/high thresholds with hysteresis and raises DAL events on transitions.
     */
    export class ThresholdDetector {
        public id: number;
        private min: number;
        private max: number;
        private lowThreshold: number;
        private highThreshold: number;
        public level: number;
        public state: ThresholdState;

        /**
         * Creates a threshold detector bound to an event source ID.
         * @param id DAL event source ID used when raising High/Low threshold events
         * @param min minimum clamp bound for input values
         * @param max maximum clamp bound for input values
         * @param lowThreshold lower trigger threshold
         * @param highThreshold upper trigger threshold
         */
        constructor(id: number, min = 0, max = 100, lowThreshold = 20, highThreshold = 80) {
            this.id = id;
            this.min = min;
            this.max = max;
            this.lowThreshold = lowThreshold;
            this.highThreshold = highThreshold;
            this.level = Math.ceil((max - min) / 2);
            this.state = ThresholdState.Normal;
        }

        /**
         * Updates the current level, evaluates threshold crossings with hysteresis, and raises events on state change.
         */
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

        /**
         * Returns the configured threshold value for the requested ThresholdState.
         */
        public threshold(t: ThresholdState): number {
            switch (t) {
                case ThresholdState.High: return this.highThreshold;
                case ThresholdState.Low: return this.lowThreshold;
                default: return (this.max - this.min) / 2;
            }
        }

        /**
         * Sets the low threshold (clamped to [min, max]), pushing highThreshold up if needed to keep them ordered.
         */
        public setLowThreshold(value: number) {
            this.lowThreshold = this.clampValue(value);
            this.highThreshold = Math.max(this.lowThreshold + 1, this.highThreshold);
        }

        /**
         * Sets the high threshold (clamped to [min, max]), pushing lowThreshold down if needed to keep them ordered.
         */
        public setHighThreshold(value: number) {
            this.highThreshold = this.clampValue(value);
            this.lowThreshold = Math.min(this.highThreshold - 1, this.lowThreshold);
        }

        /**
         * Clamps `value` to the configured [min, max] range.
         */
        private clampValue(value: number) {
            if (value < this.min) {
                return this.min;
            } else if (value > this.max) {
                return this.max;
            }
            return value;
        }

        /**
         * Transitions to a new threshold state and raises a DAL event for High or Low transitions.
         */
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
