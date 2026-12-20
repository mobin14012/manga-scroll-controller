export type ControllerCommand = 'status' | 'toggle' | 'show' | 'hide';

export interface ControllerState {
  visible: boolean;
  styled: boolean;
}

export type VisibilityResult = { visible: boolean } | { error: string };

export const ACTION_TITLE = 'Manga Scroll Controller: show or hide';
