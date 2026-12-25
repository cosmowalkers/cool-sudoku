import { useEffect } from "react";
import { Platform } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { isGameOverNow, useGameStore } from "@/stores/game-store";
import { useLocaleStore } from "@/lib/i18n";

const ARROW_DELTAS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/**
 * Web 端键盘快捷键 hook。
 * 仅在游戏页面处于焦点（useIsFocused）且未结束时响应按键，
 * 避免切到「统计」Tab 或打开弹窗时误触发后台操作。
 */
export function useKeyboardShortcuts(enabled = true) {
  const isFocused = useIsFocused();
  const difficulty = useGameStore((s) => s.difficulty);
  const isCompleted = useGameStore((s) => s.isCompleted);
  const isPaused = useGameStore((s) => s.isPaused);
  const mistakes = useGameStore((s) => s.mistakes);
  const pause = useGameStore((s) => s.pause);
  const resume = useGameStore((s) => s.resume);
  const selectCell = useGameStore((s) => s.selectCell);
  const placeNumber = useGameStore((s) => s.placeNumber);
  const erase = useGameStore((s) => s.erase);
  const toggleNotesMode = useGameStore((s) => s.toggleNotesMode);
  const undo = useGameStore((s) => s.undo);

  const lifeMode = useLocaleStore((s) => s.lifeMode);
  const isGameOver = isGameOverNow(mistakes, isCompleted, lifeMode);

  useEffect(() => {
    if (
      Platform.OS !== "web" ||
      !enabled ||
      !isFocused ||
      !difficulty ||
      isCompleted ||
      isGameOver
    ) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key;
      const lowerKey = key.toLowerCase();
      const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

      // Ctrl/Cmd + Z 撤销
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && lowerKey === "z") {
        if (!isPaused) {
          e.preventDefault();
          undo();
        }
        return;
      }

      if (hasModifier) return;

      // Space / P 暂停或继续（忽略长按重复触发，避免闪烁）
      if (key === " " || lowerKey === "p") {
        e.preventDefault();
        if (e.repeat) return;
        if (isPaused) {
          resume();
        } else {
          pause();
        }
        return;
      }

      if (isPaused) return;

      // 1-9 填数
      if (/^[1-9]$/.test(key)) {
        e.preventDefault();
        placeNumber(Number(key));
        return;
      }

      // 擦除
      if (key === "Backspace" || key === "Delete") {
        e.preventDefault();
        erase();
        return;
      }

      // 方向键移动选中格
      const delta = ARROW_DELTAS[key];
      if (delta) {
        e.preventDefault();
        const cur = useGameStore.getState().selectedCell;
        if (!cur) {
          selectCell({ row: 4, col: 4 });
          return;
        }
        const nextRow = Math.max(0, Math.min(8, cur.row + delta[0]));
        const nextCol = Math.max(0, Math.min(8, cur.col + delta[1]));
        selectCell({ row: nextRow, col: nextCol });
        return;
      }

      // N 切换笔记模式（忽略长按重复触发，避免闪烁）
      if (lowerKey === "n") {
        e.preventDefault();
        if (e.repeat) return;
        toggleNotesMode();
        return;
      }

      // Z 撤销
      if (lowerKey === "z") {
        e.preventDefault();
        undo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    enabled,
    isFocused,
    difficulty,
    isCompleted,
    isGameOver,
    isPaused,
    pause,
    resume,
    selectCell,
    placeNumber,
    erase,
    toggleNotesMode,
    undo,
  ]);
}
