import React, { useRef, useState } from 'react';
import {
  Download,
  Edit3,
  FolderOpen,
  HardDrive,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { ALL_SLOT_IDS, AUTO_SAVE_SLOT_ID } from '../../storage/saveDb';
import { INDUSTRIES } from '../../data/industries';
import { formatDateShort, formatMoney } from '../../utils/format';

export const SavesView: React.FC = () => {
  const {
    state,
    saves,
    loadSlot,
    saveToSlot,
    renameSlot,
    removeSlot,
    exportActiveJson,
    importJsonToActive,
    notify,
  } = useGameStore();

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pasteJson, setPasteJson] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const metaBySlot = new Map(saves.map((s) => [s.slotId, s]));

  const handleDownloadJson = () => {
    const json = exportActiveJson();
    if (!json || !state) {
      notify('当前没有正在经营的企业可供导出。', 'warning');
      return;
    }
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.config.companyName}-M${state.month}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('已导出当前企业 JSON 存档文件。', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importJsonToActive(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-[var(--accent)]" />
            本地存档与 JSON 备份中心
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            基于 IndexedDB 离线持久化，提供 1 个实时自动存档 + 10 个手动槽位，支持旧版本迁移与异常 JSON 自动修复。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!state}
            onClick={handleDownloadJson}
            className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border bt-divider text-xs font-semibold flex items-center gap-1.5 bt-press bt-hover-surface disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
            导出当前 JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-1.5 bt-press bt-hover-accent"
          >
            <Upload className="w-3.5 h-3.5" />
            导入 JSON 文件
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* 11 个存档槽位列表 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b bt-divider text-xs font-semibold text-[var(--ink-secondary)]">
          全部存档槽位（自动存档 + 手动槽位 1–10）
        </div>
        <div className="divide-y bt-divider">
          {ALL_SLOT_IDS.map((slotId, index) => {
            const meta = metaBySlot.get(slotId);
            const isAuto = slotId === AUTO_SAVE_SLOT_ID;
            return (
              <div
                key={slotId}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        isAuto
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-[var(--bg-well)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {isAuto ? '自动存档' : `槽位 #${index}`}
                    </span>
                    {meta ? (
                      renamingId === slotId ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            renameSlot(slotId, renameText);
                            setRenamingId(null);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="px-2 py-1 rounded bg-[var(--bg-well)] border bt-divider text-xs"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded bg-[var(--accent)] text-white font-semibold"
                          >
                            确定
                          </button>
                        </form>
                      ) : (
                        <span className="font-semibold text-sm truncate">{meta.saveName}</span>
                      )
                    ) : (
                      <span className="text-[var(--ink-muted)]">空槽位</span>
                    )}
                    {meta?.bankrupt && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--danger-soft)] text-[var(--danger)] font-semibold">
                        已破产
                      </span>
                    )}
                  </div>

                  {meta && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--ink-secondary)] tabular-nums">
                      <span>{INDUSTRIES[meta.industryId]?.name ?? meta.industryId}</span>
                      <span>第 {meta.month} 月</span>
                      <span>现金 {formatMoney(meta.cash, true)}</span>
                      <span>估值 {formatMoney(meta.valuation, true)}</span>
                      <span>更新于 {formatDateShort(meta.updatedAt)}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {state && !isAuto && (
                    <button
                      type="button"
                      onClick={() => saveToSlot(slotId)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-semibold flex items-center gap-1 bt-press"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {meta ? '覆盖保存' : '存入此槽位'}
                    </button>
                  )}
                  {meta && (
                    <>
                      <button
                        type="button"
                        onClick={() => loadSlot(slotId)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--positive)] text-white font-semibold flex items-center gap-1 bt-press"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        读取
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(slotId);
                          setRenameText(meta.saveName);
                        }}
                        className="p-1.5 rounded-lg bg-[var(--bg-well)] text-[var(--ink-secondary)] bt-press"
                        aria-label="重命名存档"
                        title="重命名"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {deletingId === slotId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              removeSlot(slotId);
                              setDeletingId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)] text-white font-semibold bt-press"
                          >
                            确认删除
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(null)}
                            className="px-2 py-1.5 rounded-lg bg-[var(--bg-well)] bt-press"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeletingId(slotId)}
                          className="p-1.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] bt-press"
                          aria-label="删除存档"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 粘贴 JSON 恢复/迁移工具 */}
      <section className="bt-panel p-5 space-y-3 text-xs">
        <div className="font-semibold text-sm">粘贴 JSON 存档或损坏存档容错恢复</div>
        <textarea
          rows={4}
          value={pasteJson}
          onChange={(e) => setPasteJson(e.target.value)}
          placeholder="将导出的 JSON 存档文本粘贴至此，系统将自动校验版本、迁移缺失字段并恢复有效经营状态…"
          className="w-full p-3 rounded-xl bg-[var(--bg-well)] border bt-divider font-mono text-xs"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!pasteJson.trim()}
            onClick={() => {
              importJsonToActive(pasteJson);
              setPasteJson('');
            }}
            className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold bt-press disabled:opacity-40"
          >
            解析并恢复存档
          </button>
        </div>
      </section>
    </div>
  );
};
