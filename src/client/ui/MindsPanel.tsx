import { useEffect, useRef, useState } from 'react';
import type { MindsView, MindView } from '../../worker/protocol.ts';
import { useMatch } from '../game/match.ts';
import css from './MindsPanel.module.css';
import { text } from './text.ts';

const WIDTH = 440;
const COLORS = ['#f2b04c', '#8f98ff'] as const;

/** Debug view: plans of both teams, jobs of all bots, and where one side sees danger. */
export function MindsPanel() {
  const minds = useMatch((state) => state.minds);
  const [side, setSide] = useState<0 | 1>(1);
  if (!minds) return null;
  return (
    <section className={css.panel} data-testid="minds">
      <h2>{text.minds.title}</h2>
      <DangerMap minds={minds} side={side} />
      {([0, 1] as const).map((team) => (
        <div key={team} className={css.team} data-team={team}>
          <button type="button" aria-pressed={side === team} onClick={() => setSide(team)}>
            {minds.plans[team].options.map(({ name, score }) => (
              <span key={name}>
                {name} <b>{score.toFixed(0)}</b>
              </span>
            ))}
          </button>
          {minds.bots
            .filter((bot) => bot.team === team)
            .map((bot) => (
              <Mind key={bot.id} bot={bot} />
            ))}
        </div>
      ))}
    </section>
  );
}

function Mind({ bot }: { bot: MindView }) {
  const { champion, alive, doing, retreating, chances, scores } = bot;
  const t = text.minds;
  return (
    <p data-dead={!alive || undefined}>
      <b>{text.champions[champion]?.name ?? champion}</b>
      <em>{alive ? doing : t.fallen}</em>
      {alive && (
        <small>
          {scores.map(({ name, score }) => `${name} ${score.toFixed(0)}`).join(' · ')}
          {chances !== null && ` | ${t.chances} ${Math.round(chances * 100)} %`}
          {retreating && ` | ${t.retreating}`}
        </small>
      )}
    </p>
  );
}

function DangerMap({ minds, side }: { minds: MindsView; side: 0 | 1 }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { cols, rows } = minds.plans[side];
  const height = Math.round((WIDTH * rows) / cols);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context) draw(context, minds, side);
  }, [minds, side]);
  return <canvas ref={canvas} width={WIDTH} height={height} />;
}

function draw(context: CanvasRenderingContext2D, { bots, plans }: MindsView, side: 0 | 1): void {
  const { cols, rows, danger } = plans[side];
  const size = WIDTH / cols;
  const height = size * rows;
  context.fillStyle = '#12111a';
  context.fillRect(0, 0, WIDTH, height);
  danger.forEach((value, i) => {
    context.fillStyle = `rgba(228, 74, 58, ${value * 0.75})`;
    context.fillRect((i % cols) * size, height - (Math.floor(i / cols) + 1) * size, size - 1, size - 1);
  });
  // One square is ten units wide, and the middle of the map is the zero point.
  const at = (x: number, y: number) => [WIDTH / 2 + (x / 10) * size, height / 2 - (y / 10) * size] as const;
  context.lineWidth = 2;
  for (const bot of bots) {
    if (!bot.alive) continue;
    context.strokeStyle = COLORS[bot.team];
    context.fillStyle = COLORS[bot.team];
    context.beginPath();
    context.moveTo(...at(bot.x, bot.y));
    context.lineTo(...at(bot.toX, bot.toY));
    context.stroke();
    context.beginPath();
    context.arc(...at(bot.x, bot.y), 5, 0, Math.PI * 2);
    context.fill();
  }
}
