/* eslint-disable react/prop-types */
/* Lies over the robot while it shows you round, wherever it is: a tap has it wait,
   or go on. */
import { useRef } from 'react';
import { useAnimationFrame } from 'framer-motion';
import { nano } from '../nano/nano';

const GuideButton = ({ onPoke }) => {
  const button = useRef(null);
  useAnimationFrame(() => {
    const { style } = button.current;
    const at = nano.guide && nano.solid >= 1 && nano.where;
    style.visibility = at ? 'visible' : 'hidden';
    if (!at) return;
    style.width = `${Math.max(44, at.unit * 0.9)}px`;
    style.height = `${Math.max(44, at.unit * 1.3)}px`;
    style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
  });
  return (
    <button
      ref={button}
      type="button"
      onClick={onPoke}
      aria-label="Your guide: tap to go on, or to wait"
      className="absolute z-20 left-0 top-0 rounded-full cursor-pointer"
    />
  );
};

export default GuideButton;
