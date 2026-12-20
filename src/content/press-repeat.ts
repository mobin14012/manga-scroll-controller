import type { Settings } from '../shared/settings.ts';

type RepeatSettings = Pick<Settings, 'autoRepeat' | 'initialDelay' | 'repeatInterval'>;

export class PressRepeat {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private token = 0;

  start(settings: RepeatSettings, step: (repeated: boolean) => void): void {
    this.stop();
    const token = this.token;
    const repeat = () => {
      this.timer = undefined;
      step(true);
      if (token === this.token) this.timer = setTimeout(repeat, settings.repeatInterval);
    };
    step(false);
    if (settings.autoRepeat && token === this.token) this.timer = setTimeout(repeat, settings.initialDelay);
  }

  stop(): void {
    this.token++;
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
