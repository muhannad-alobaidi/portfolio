import { setStage } from '../../utils/stage';
import { nano } from '../nano/nano';

/* tell the robot, from wherever you are pointing at */
export const order = what => {
  setStage({ holo: false });
  nano.command?.(what);
};
