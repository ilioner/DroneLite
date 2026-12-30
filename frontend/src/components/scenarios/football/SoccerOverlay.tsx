import styled from '@emotion/styled';
import { ArrowCounterClockwise, Play, Trophy, X } from '@phosphor-icons/react';
import { Button, Metric, Stack, StatusBadge } from '@/components/ui/primitives';
import {
  LabOverlayBackdrop,
  LabOverlayBody,
  LabOverlayClose,
  LabOverlayFooter,
  LabOverlayHeader,
  LabOverlaySurface,
} from '@/components/workbench';
import { getMvpRating } from './simulation';
import type { AiDifficulty, MatchFormat, SoccerConfig, SoccerState, TeamSize } from './types';

export type SoccerOverlayMode = 'briefing' | 'rules' | 'set_end' | 'match_end' | null;

const OptionRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const OptionTwo = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const ChoiceCard = styled.button<{ $active: boolean }>`
  padding: 11px 12px;
  border: 1px solid ${({ $active }) => ($active ? '#22d3ee' : 'rgba(148, 163, 184, 0.22)')};
  border-radius: 10px;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.16)' : 'rgba(15, 25, 41, 0.68)')};
  color: #f1f5f9;
  text-align: left;
  cursor: pointer;

  strong {
    display: block;
    font-size: 13px;
    color: ${({ $active }) => ($active ? '#67e8f9' : '#f8fafc')};
  }

  span {
    display: block;
    margin-top: 3px;
    color: #94a3b8;
    font-size: 11px;
    line-height: 1.45;
  }
`;

const FieldLabel = styled.div`
  margin-bottom: 6px;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 700;
`;

const RuleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 540px) {
    grid-template-columns: 1fr;
  }
`;

const RuleCard = styled.div`
  padding: 11px 13px;
  border: 1px solid rgba(56, 189, 248, 0.2);
  border-radius: 10px;
  background: rgba(15, 25, 41, 0.64);

  strong {
    display: block;
    color: #67e8f9;
    font-size: 12px;
  }

  p {
    margin: 4px 0 0;
    color: #cbd5e1;
    font-size: 12px;
    line-height: 1.55;
  }
`;

const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 520px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const SetTable = styled.div`
  display: grid;
  gap: 6px;
`;

const SetRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 9px 12px;
  border: 1px solid rgba(56, 189, 248, 0.16);
  border-radius: 8px;
  background: rgba(6, 12, 22, 0.72);
  font-size: 12px;
  color: #cbd5e1;

  strong {
    font-family: ${({ theme }) => theme.typography.mono};
    color: #f8fafc;
  }
`;

export function SoccerOverlay({
  mode,
  state,
  onConfigChange,
  onStart,
  onNextSet,
  onRematch,
  onOpenRules,
  onClose,
  onExit,
}: {
  mode: SoccerOverlayMode;
  state: SoccerState;
  onConfigChange: (partial: Partial<SoccerConfig>) => void;
  onStart: () => void;
  onNextSet: () => void;
  onRematch: () => void;
  onOpenRules: () => void;
  onClose: () => void;
  onExit: () => void;
}) {
  if (!mode) return null;

  const title =
    mode === 'briefing'
      ? '无人机足球 · FIDA D-40 赛前设置'
      : mode === 'rules'
        ? 'FIDA Class 40 / FAI F9A-A 竞赛规程'
        : mode === 'set_end'
          ? `第 ${state.setNumber} 局结束`
          : '全场赛后复盘报告';

  const canClose = mode === 'rules';
  const mvp = getMvpRating(state);

  return (
    <>
      <LabOverlayBackdrop
        type="button"
        aria-label="关闭面板"
        onClick={() => {
          if (canClose) onClose();
        }}
      />
      <LabOverlaySurface
        $dialog
        $dialogWidth={mode === 'rules' ? '660px' : '620px'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <LabOverlayHeader>
          <div>
            <h2>{title}</h2>
            <p>
              {mode === 'briefing'
                ? '16m × 7m × 4.5m 标准网笼 · Ø60cm 悬空环形球门 · 球笼无人机本体穿门得分'
                : mode === 'rules'
                  ? '基于国际无人机足球联合会（FIDA）Class 40 及国际航联 F9A-A 核心竞赛条款'
                  : '实时统计来自本场物理仿真判定'}
            </p>
          </div>
          {canClose ? (
            <LabOverlayClose type="button" variant="ghost" aria-label="关闭规程面板" onClick={onClose}>
              <X size={18} weight="bold" aria-hidden="true" />
            </LabOverlayClose>
          ) : null}
        </LabOverlayHeader>

        <LabOverlayBody>
          {mode === 'briefing' ? (
            <Stack gap={4}>
              <div>
                <FieldLabel>比赛赛制</FieldLabel>
                <OptionRow>
                  {([
                    ['bo3', '正式三局两胜', '3:00/局，平局加 5s 点球决胜'],
                    ['single', '快速单局', '3:00 连续计时体验赛'],
                    ['penalty', '点球大战', '1v1 前锋 vs 守门员 5 秒对决'],
                  ] as Array<[MatchFormat, string, string]>).map(([val, label, desc]) => (
                    <ChoiceCard
                      key={val}
                      type="button"
                      $active={state.config.format === val}
                      onClick={() => onConfigChange({ format: val })}
                    >
                      <strong>{label}</strong>
                      <span>{desc}</span>
                    </ChoiceCard>
                  ))}
                </OptionRow>
              </div>

              <div>
                <FieldLabel>编队人数</FieldLabel>
                <OptionTwo>
                  {([
                    [5, '5v5 官方满编（D-40）', '前锋 · 引导 · 自由人 · 后卫 · 守门员'],
                    [3, '3v3 精简对抗（入门）', '前锋 · 引导 · 守门员，节奏更清晰'],
                  ] as Array<[TeamSize, string, string]>).map(([val, label, desc]) => (
                    <ChoiceCard
                      key={val}
                      type="button"
                      $active={state.config.teamSize === val}
                      onClick={() => onConfigChange({ teamSize: val })}
                    >
                      <strong>{label}</strong>
                      <span>{desc}</span>
                    </ChoiceCard>
                  ))}
                </OptionTwo>
              </div>

              <div>
                <FieldLabel>AI 对抗强度</FieldLabel>
                <OptionRow>
                  {([
                    ['rookie', '入门', '速度较缓，适合练穿门与定高'],
                    ['standard', '标准', '均衡拦截与越位回防'],
                    ['pro', '竞技', '紧贴卡位与高速冲刺反击'],
                  ] as Array<[AiDifficulty, string, string]>).map(([val, label, desc]) => (
                    <ChoiceCard
                      key={val}
                      type="button"
                      $active={state.config.difficulty === val}
                      onClick={() => onConfigChange({ difficulty: val })}
                    >
                      <strong>{label}</strong>
                      <span>{desc}</span>
                    </ChoiceCard>
                  ))}
                </OptionRow>
              </div>

              <div>
                <FieldLabel>首发操控位置（赛中可按 Tab 随时切换）</FieldLabel>
                <OptionRow>
                  {([
                    ['striker', '前锋（推荐）', '黄飘带标识，唯一可得分球'],
                    ['guide', '引导手', '掩护前锋，冲撞清开防守'],
                    ['keeper', '守门员', '镇守己方门前拦截射门'],
                  ] as Array<[SoccerConfig['playerRole'], string, string]>).map(([val, label, desc]) => (
                    <ChoiceCard
                      key={val}
                      type="button"
                      $active={state.config.playerRole === val}
                      onClick={() => onConfigChange({ playerRole: val })}
                    >
                      <strong>{label}</strong>
                      <span>{desc}</span>
                    </ChoiceCard>
                  ))}
                </OptionRow>
              </div>
            </Stack>
          ) : null}

          {mode === 'rules' ? (
            <RuleGrid>
              <RuleCard>
                <strong>1. 场地与球门（FIDA D-40）</strong>
                <p>标准封闭网笼 16m × 7m × 4.5m；两端悬空环形球门内径 60cm、外径 100cm，距底网 1.5m、圆心高 2.2m，配备红外过门传感器。</p>
              </RuleCard>
              <RuleCard>
                <strong>2. 球笼机体与角色标识</strong>
                <p>球笼外径 40cm，蓝/红 LED 灯带区分双方；每队仅 1 架佩戴金色光环与飘带的「前锋」球具备得分资格，其余队员负责掩护、拦截与守门。</p>
              </RuleCard>
              <RuleCard>
                <strong>3. 得分与越位解除（核心规则）</strong>
                <p>前锋自前向后穿过对方球门得 1 分，随后全队立即进入「越位锁定」。须所有在场本方无人机全部退回中线（z=0）后方，方可解除越位再次进攻。</p>
              </RuleCard>
              <RuleCard>
                <strong>4. 犯规与 5 秒点球</strong>
                <p>越位期间强行穿门判无效并记警告；防守队员从后向前「逆向穿入己方球门」属犯规。累计 2 次警告判罚 5 秒 1v1 点球（前锋中线起飞 vs 守门员）。</p>
              </RuleCard>
              <RuleCard>
                <strong>5. 赛制与电池管理</strong>
                <p>正式赛为三局两胜（Bo3），每局 3 分钟连续计时；局平进入 5 秒突然死亡点球。局间更换满电竞赛电池。</p>
              </RuleCard>
              <RuleCard>
                <strong>6. 操控提示</strong>
                <p>WASD 水平平移，Space/C 升降（默认开启 G 键 2.2m 定高辅助便于瞄准球门），Q/E 转向，Shift 冲刺，Tab 切换角色，V 切换视角。</p>
              </RuleCard>
            </RuleGrid>
          ) : null}

          {mode === 'set_end' || mode === 'match_end' ? (
            <Stack gap={4}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <StatusBadge tone={state.matchWinner === 'blue' || state.blue.setsWon > state.red.setsWon ? 'success' : state.matchWinner === 'red' ? 'danger' : 'warning'}>
                  <Trophy size={14} aria-hidden="true" />
                  {mode === 'match_end'
                    ? state.matchWinner === 'blue'
                      ? '蓝队夺冠胜利'
                      : state.matchWinner === 'red'
                        ? '红队获胜，再接再厉'
                        : '双方战平'
                    : `当前局分：蓝队 ${state.blue.setsWon} : ${state.red.setsWon} 红队`}
                </StatusBadge>
                {mode === 'match_end' ? (
                  <StatusBadge tone="info">MVP 评级 · {mvp.grade}（{mvp.score} 分）</StatusBadge>
                ) : null}
              </div>

              <StatGrid>
                <Metric>
                  <strong>{state.blue.goals} : {state.red.goals}</strong>
                  <span>本局比分（蓝:红）</span>
                </Metric>
                <Metric>
                  <strong>{state.playerGoals}</strong>
                  <span>个人进球</span>
                </Metric>
                <Metric>
                  <strong>{state.playerSaves}</strong>
                  <span>关键扑救</span>
                </Metric>
                <Metric>
                  <strong>{state.blue.offsideClears}</strong>
                  <span>越位解除</span>
                </Metric>
                <Metric>
                  <strong>{state.blue.offsideViolations}</strong>
                  <span>越位无效射门</span>
                </Metric>
                <Metric>
                  <strong>{state.blue.reverseEntryFouls}</strong>
                  <span>逆向入网犯规</span>
                </Metric>
              </StatGrid>

              {state.setHistory.length > 0 ? (
                <SetTable>
                  {state.setHistory.map((item) => (
                    <SetRow key={item.setNumber}>
                      <span>第 {item.setNumber} 局{item.decidedByPenalty ? '（点球决胜）' : ''}</span>
                      <strong>{item.blueGoals} : {item.redGoals} · {item.winner === 'blue' ? '蓝胜' : item.winner === 'red' ? '红胜' : '平局'}</strong>
                    </SetRow>
                  ))}
                </SetTable>
              ) : null}

              {mode === 'match_end' ? (
                <p style={{ margin: 0, color: '#cbd5e1', fontSize: 13 }}>{mvp.comment}</p>
              ) : (
                <p style={{ margin: 0, color: '#94a3b8', fontSize: 12 }}>
                  局间已完成竞赛电池更换，点击进入下一局继续比赛。
                </p>
              )}
            </Stack>
          ) : null}
        </LabOverlayBody>

        <LabOverlayFooter>
          {mode === 'briefing' ? (
            <>
              <Button type="button" variant="secondary" onClick={onOpenRules}>
                查看比赛规程
              </Button>
              <Button type="button" variant="secondary" onClick={onExit}>
                返回大厅
              </Button>
              <Button type="button" onClick={onStart}>
                <Play size={16} weight="fill" aria-hidden="true" />
                开始比赛
              </Button>
            </>
          ) : null}
          {mode === 'rules' ? (
            <Button type="button" onClick={onClose}>
              我已了解
            </Button>
          ) : null}
          {mode === 'set_end' ? (
            <Button type="button" onClick={onNextSet}>
              <Play size={16} weight="fill" aria-hidden="true" />
              进入第 {state.setNumber + 1} 局
            </Button>
          ) : null}
          {mode === 'match_end' ? (
            <>
              <Button type="button" variant="secondary" onClick={onExit}>
                退出场景
              </Button>
              <Button type="button" onClick={onRematch}>
                <ArrowCounterClockwise size={16} aria-hidden="true" />
                重新设置 / 再来一局
              </Button>
            </>
          ) : null}
        </LabOverlayFooter>
      </LabOverlaySurface>
    </>
  );
}
