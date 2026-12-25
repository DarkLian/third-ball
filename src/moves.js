// The strokes in the "Strokes" menu and in the README: what they are called, what your hands do for them, and how tools/record.mjs plays each one for its recording in media/strokes.
// keys: what you hold, as shown. how: what the mouse does.
// rec: the ball that comes (feeds.js) and where to, or serve. fh: which side. btn: 1 left button, 2 right. hold: other keys, held from the moment the ball is on its way (early: already before that). push: how fast the mouse goes at most, in m/s of the racket, aim: and how far to
// the side for each metre forward. draw: metres drawn back first
export const MOVES = [
  { id: 'drive', name: 'Forehand drive', keys: [], how: 'Put the racket on the ring, then push forward as it closes.', rec: { ball: 'easy', place: 3, fh: true, push: 2.6 } },
  { id: 'block', name: 'Block', keys: [], how: 'Only put the racket on the ring. Do not push.', rec: { ball: 'loop', place: 1, fh: false, push: 0 } },
  { id: 'loop', name: 'Forehand topspin', keys: ['L'], how: 'Draw back a little, then push forward fast.', rec: { ball: 'easy', place: 3, fh: true, btn: 1, push: 4, draw: 0.07 } },
  { id: 'backhand', name: 'Backhand topspin', keys: ['L'], how: 'Push forward fast. A ball at your body or on the other side is a backhand by itself.', rec: { ball: 'easy', place: 1, fh: false, btn: 1, push: 3.6 } },
  { id: 'push', name: 'Backspin push', keys: ['R'], how: 'Push forward gently under a backspin ball.', rec: { ball: 'chop', place: 1, fh: false, btn: 2, push: 1.4 } },
  { id: 'aim', name: 'Aiming to the side', keys: ['L'], how: 'Push at an angle: the ball goes the way you push.', rec: { ball: 'easy', place: 3, fh: true, btn: 1, push: 3, aim: -0.75 } },
  { id: 'hook', name: 'Sidespin loop', keys: ['L', 'Q'], how: 'Push forward fast. Q brushes the ball to the left, E to the right.', rec: { ball: 'easy', place: 3, fh: true, btn: 1, hold: ['KeyQ'], push: 3.6 } },
  { id: 'fast', name: 'Fast and deep', keys: ['L', 'W'], how: 'Press W once the ball is on its way, and push hard. It has to be a clean hit.', rec: { ball: 'easy', place: 3, fh: true, btn: 1, hold: ['KeyW'], push: 4.6 } },
  { id: 'drop', name: 'Drop shot', keys: ['R', 'S'], how: 'Press S once the ball is on its way, and push gently.', rec: { ball: 'shortback', place: 3, fh: true, btn: 2, hold: ['KeyS'], push: 1 } },
  { id: 'banana', name: 'Banana flick', keys: ['L', 'E', 'W'], how: 'A short ball on the backhand, over the table: push forward fast. Left-handed, hold Q instead of E.', rec: { ball: 'shortback', place: 1, fh: false, btn: 1, hold: ['KeyE', 'KeyW'], push: 4.4 } },
  { id: 'smash', name: 'Smash', keys: [], how: 'A high ball: put the racket on the ring, wait until the ball has come down, then push hard.', rec: { ball: 'high', place: 3, fh: true, push: 4.6 } },
  { id: 'lob', name: 'Lob', keys: ['S'], how: 'Hold S early to back away from the table, then push gently.', rec: { ball: 'smash', place: 3, pace: 0, fh: true, hold: ['KeyS'], early: true, push: 1.1 } },
  { id: 'topserve', name: 'Topspin serve', keys: ['Space', 'L'], how: 'Space throws the ball up. Push through it as it falls.', rec: { serve: true, fh: true, btn: 1, push: 3.4 } },
  { id: 'backserve', name: 'Backspin serve', keys: ['Space', 'R'], how: 'Space throws the ball up. Push gently through it as it falls.', rec: { serve: true, fh: false, btn: 2, push: 2 } },
  { id: 'sideserve', name: 'Sidespin serve', keys: ['Space', 'R', 'E'], how: 'Space throws the ball up. Draw the mouse to the left, then sweep it to the right through the falling ball. With Q, the other way round.', rec: { serve: true, fh: false, btn: 2, hold: ['KeyE'], push: 3, sweep: 1 } },
];
