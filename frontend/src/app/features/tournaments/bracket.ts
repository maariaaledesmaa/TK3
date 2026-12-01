import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Match, TournamentDetail } from '../../core/models';
import { Avatar } from '../../shared/avatar';

interface Column {
  number: number;
  name: string;
  completed: boolean;
  /** null = hueco "por determinar" (ronda aún no generada) */
  matches: (Match | null)[];
}

const NAMES: Record<number, string> = { 0: 'Final', 1: 'Semifinales', 2: 'Cuartos de final', 3: 'Octavos de final' };

/** Cuadro KO: una columna por ronda. Las rondas futuras se muestran como huecos por determinar. */
@Component({
  selector: 'app-bracket',
  imports: [RouterLink, Avatar],
  template: `
    <div class="bracket">
      @for (col of columns(); track col.number) {
        <section class="round">
          <h3>{{ col.name }} @if (col.completed) { <span class="chip ok">✓</span> }</h3>
          <div class="matches">
            @for (m of col.matches; track $index) {
              @if (m) {
                <article class="match" [class.bye]="m.is_bye" [class.pending]="m.status === 'pendiente'">
                  @if (m.is_bye) { <span class="ribbon">Pase BYE</span> }
                  <div class="p" [class.win]="m.winner?.id === m.player1?.id && m.winner" [class.lose]="m.winner && m.winner.id !== m.player1?.id">
                    @if (m.player1) { <app-avatar [logo]="m.player1.logo" [size]="26" /> <span class="nick">{{ m.player1.nick }}</span> }
                    @if (m.score1 !== null) { <span class="sc">{{ m.score1 }}</span> }
                    @if (m.winner?.id === m.player1?.id && m.winner) { <span class="tick">✓</span> }
                  </div>
                  <div class="p" [class.win]="m.winner?.id === m.player2?.id && m.winner" [class.lose]="m.winner && m.winner.id !== m.player2?.id && !m.is_bye">
                    @if (m.player2) {
                      <app-avatar [logo]="m.player2.logo" [size]="26" /> <span class="nick">{{ m.player2.nick }}</span>
                      @if (m.score2 !== null) { <span class="sc">{{ m.score2 }}</span> }
                      @if (m.winner?.id === m.player2.id) { <span class="tick">✓</span> }
                    } @else if (m.is_bye) {
                      <span class="muted">— pasa automáticamente —</span>
                    } @else {
                      <span class="muted">Por determinar</span>
                    }
                  </div>
                  @if (canPlay() && m.status === 'pendiente' && m.player1 && m.player2) {
                    <a class="btn small primary play" [routerLink]="['/torneos', tournament().id, 'combate', m.id]">⚔️ Resolver</a>
                  }
                </article>
              } @else {
                <article class="match tbd"><div class="p muted">Por determinar</div><div class="p muted">Por determinar</div></article>
              }
            }
          </div>
        </section>
      }

      <section class="round champ">
        <h3>Campeón</h3>
        <div class="matches">
          <article class="match trophy">
            @if (tournament().champion; as c) {
              <div class="big">🏆</div>
              <app-avatar [logo]="c.logo" [size]="48" />
              <strong>{{ c.nick }}</strong>
            } @else {
              <div class="big dim">🏆</div>
              <span class="muted">Por decidir</span>
            }
          </article>
        </div>
      </section>
    </div>
  `,
  styles: `
    .bracket { display: flex; gap: 30px; overflow-x: auto; padding: 6px 4px 18px; align-items: stretch; }
    .round { display: flex; flex-direction: column; min-width: 236px; }
    .round h3 { text-align: center; color: var(--ink-soft); font-size: .9rem; text-transform: uppercase; letter-spacing: .05em; }
    .matches { display: flex; flex-direction: column; justify-content: space-around; gap: 14px; flex: 1; }
    .match { position: relative; background: #fff; border: 2px solid var(--line); border-radius: 14px; padding: 6px; box-shadow: var(--shadow); }
    .match::after { content: ''; position: absolute; right: -32px; top: 50%; width: 30px; border-top: 3px solid var(--line); }
    .champ .match::after, .round:nth-last-child(2) .match::after { display: none; }
    .match.pending { border-color: var(--honey); }
    .match.bye { border-style: dashed; border-color: var(--sage); background: #f3f9f5; }
    .match.tbd { opacity: .55; background: #faf4ec; }
    .p { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px; min-height: 40px; }
    .p + .p { border-top: 1px dashed var(--line); }
    .p.win { background: #e5f2ea; font-weight: 800; }
    .p.lose { opacity: .55; }
    .nick { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sc { font-variant-numeric: tabular-nums; font-weight: 800; color: var(--ink-soft); }
    .tick { color: var(--sage-dark); }
    .ribbon { position: absolute; top: -11px; left: 12px; background: var(--sage); color: #fff; font-size: .7rem; font-weight: 800; padding: 1px 10px; border-radius: 999px; }
    .play { margin: 6px 6px 2px; width: calc(100% - 12px); justify-content: center; }
    .trophy { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px; text-align: center; background: #fff8e1; border-color: var(--honey); }
    .big { font-size: 2.6rem; } .dim { opacity: .35; }
  `,
})
export class Bracket {
  readonly tournament = input.required<TournamentDetail>();
  /** Si es false (torneo finalizado) no se ofrecen botones de resolver. */
  readonly canPlay = input(true);

  protected readonly columns = computed<Column[]>(() => {
    const t = this.tournament();
    const cols: Column[] = [];
    for (let r = 1; r <= t.rounds_total; r++) {
      const real = t.rounds.find((x) => x.number === r);
      const expected = t.bracket_size / 2 ** r;
      cols.push({
        number: r,
        name: real?.name ?? NAMES[t.rounds_total - r] ?? `Ronda ${r}`,
        completed: real?.completed ?? false,
        matches: real ? real.matches : Array.from({ length: expected }, () => null),
      });
    }
    return cols;
  });
}
