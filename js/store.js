(function (global) {
  'use strict';

  const STORAGE_KEY = 'daygrid_schedule_v1';
  const T = global.DayGridTime;

  const CATEGORIES = [
    { id: 'business', label: 'Business', color: '#2563EB', soft: '#EFF6FF', border: '#93C5FD' },
    { id: 'study', label: 'Study', color: '#7C3AED', soft: '#F5F3FF', border: '#C4B5FD' },
    { id: 'gym', label: 'Gym', color: '#059669', soft: '#ECFDF5', border: '#6EE7B7' },
    { id: 'chores', label: 'Chores', color: '#D97706', soft: '#FFFBEB', border: '#FCD34D' },
    { id: 'personal', label: 'Personal', color: '#0D9488', soft: '#F0FDFA', border: '#5EEAD4' },
  ];

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function buildInitialState() {
    const today = T.getTodayKey();
    const defaults = [
      {
        id: 'def_business',
        title: 'Work on business',
        category: 'business',
        startMin: 16 * 60,
        durationMin: 90,
        autoApply: true,
      },
      {
        id: 'def_gym',
        title: 'Hit the gym',
        category: 'gym',
        startMin: 18 * 60 + 30,
        durationMin: 60,
        autoApply: true,
      },
      {
        id: 'def_chores',
        title: 'Daily chores & reset',
        category: 'chores',
        startMin: 20 * 60,
        durationMin: 30,
        autoApply: true,
      },
    ];

    const todayBlocks = [
      {
        id: uid('blk'),
        title: 'Work on business',
        category: 'business',
        startMin: 16 * 60,
        durationMin: 90,
        done: false,
        defaultId: 'def_business',
      },
      {
        id: uid('blk'),
        title: 'Study for college exams',
        category: 'study',
        startMin: 17 * 60 + 30,
        durationMin: 60,
        done: false,
        defaultId: null,
      },
      {
        id: uid('blk'),
        title: 'Hit the gym',
        category: 'gym',
        startMin: 18 * 60 + 30,
        durationMin: 60,
        done: false,
        defaultId: 'def_gym',
      },
      {
        id: uid('blk'),
        title: 'Daily chores & reset',
        category: 'chores',
        startMin: 20 * 60,
        durationMin: 30,
        done: false,
        defaultId: 'def_chores',
      },
    ];

    return {
      selectedDate: today,
      use24h: false,
      showEarlyHours: false,
      unscheduled: [
        { id: uid('tsk'), title: 'Practice exam past papers', category: 'study', durationMin: 45 },
        { id: uid('tsk'), title: 'Reply to client emails', category: 'business', durationMin: 20 },
        { id: uid('tsk'), title: 'Quick dishes & laundry', category: 'chores', durationMin: 15 },
      ],
      defaults: defaults,
      blocksByDate: {
        [today]: todayBlocks,
      },
      appliedDefaultsByDate: {
        [today]: defaults.map((d) => d.id),
      },
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = buildInitialState();
        saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return Object.assign(
        {
          selectedDate: T.getTodayKey(),
          use24h: false,
          showEarlyHours: false,
          unscheduled: [],
          defaults: [],
          blocksByDate: {},
          appliedDefaultsByDate: {},
        },
        parsed
      );
    } catch (_err) {
      return buildInitialState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore storage quota errors in restricted environments
    }
  }

  function createStore() {
    let state = loadState();
    const listeners = new Set();

    function notify() {
      saveState(state);
      listeners.forEach((fn) => fn(state));
    }

    function ensureDateDefaults(dateKey) {
      if (!state.blocksByDate[dateKey]) {
        state.blocksByDate[dateKey] = [];
      }
      if (!state.appliedDefaultsByDate[dateKey]) {
        state.appliedDefaultsByDate[dateKey] = [];
      }

      let changed = false;
      const applied = new Set(state.appliedDefaultsByDate[dateKey]);
      state.defaults.forEach((def) => {
        if (def.autoApply && !applied.has(def.id)) {
          state.blocksByDate[dateKey].push({
            id: uid('blk'),
            title: def.title,
            category: def.category,
            startMin: def.startMin,
            durationMin: def.durationMin,
            done: false,
            defaultId: def.id,
          });
          applied.add(def.id);
          changed = true;
        }
      });

      if (changed) {
        state.appliedDefaultsByDate[dateKey] = Array.from(applied);
        sortDateBlocks(dateKey);
      }
    }

    function sortDateBlocks(dateKey) {
      if (!state.blocksByDate[dateKey]) return;
      state.blocksByDate[dateKey].sort((a, b) => a.startMin - b.startMin || a.durationMin - b.durationMin);
    }

    ensureDateDefaults(state.selectedDate);

    return {
      CATEGORIES,
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      getState() {
        return state;
      },
      getCategory(id) {
        return CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];
      },
      getBlocksForDate(dateKey) {
        return state.blocksByDate[dateKey] || [];
      },
      setSelectedDate(dateKey) {
        state.selectedDate = dateKey;
        ensureDateDefaults(dateKey);
        notify();
      },
      toggle24h() {
        state.use24h = !state.use24h;
        notify();
      },
      toggleEarlyHours() {
        state.showEarlyHours = !state.showEarlyHours;
        notify();
      },
      addUnscheduledTask(task) {
        const item = {
          id: uid('tsk'),
          title: task.title.trim(),
          category: task.category || 'personal',
          durationMin: Math.max(5, Number(task.durationMin) || 30),
        };
        if (!item.title) return null;
        state.unscheduled.unshift(item);
        notify();
        return item;
      },
      removeUnscheduledTask(taskId) {
        state.unscheduled = state.unscheduled.filter((t) => t.id !== taskId);
        notify();
      },
      addBlock(dateKey, block) {
        if (!state.blocksByDate[dateKey]) state.blocksByDate[dateKey] = [];
        const startMin = Math.max(0, Math.min(1435, Number(block.startMin) || 0));
        const maxDur = Math.max(5, 1440 - startMin);
        const durationMin = Math.max(5, Math.min(maxDur, Number(block.durationMin) || 30));

        const newBlock = {
          id: uid('blk'),
          title: block.title.trim(),
          category: block.category || 'personal',
          startMin,
          durationMin,
          done: false,
          defaultId: block.defaultId || null,
        };
        if (!newBlock.title) return null;

        state.blocksByDate[dateKey].push(newBlock);
        sortDateBlocks(dateKey);
        notify();
        return newBlock;
      },
      updateBlock(dateKey, blockId, patch) {
        const list = state.blocksByDate[dateKey];
        if (!list) return;
        const idx = list.findIndex((b) => b.id === blockId);
        if (idx === -1) return;

        const next = Object.assign({}, list[idx], patch);
        next.startMin = Math.max(0, Math.min(1435, Number(next.startMin)));
        const maxDur = Math.max(5, 1440 - next.startMin);
        next.durationMin = Math.max(5, Math.min(maxDur, Number(next.durationMin)));
        if (typeof next.title === 'string') {
          next.title = next.title.trim() || list[idx].title;
        }
        list[idx] = next;
        sortDateBlocks(dateKey);
        notify();
      },
      deleteBlock(dateKey, blockId) {
        if (!state.blocksByDate[dateKey]) return;
        state.blocksByDate[dateKey] = state.blocksByDate[dateKey].filter((b) => b.id !== blockId);
        notify();
      },
      unscheduleBlock(dateKey, blockId) {
        const list = state.blocksByDate[dateKey] || [];
        const target = list.find((b) => b.id === blockId);
        if (!target) return;
        state.blocksByDate[dateKey] = list.filter((b) => b.id !== blockId);
        state.unscheduled.unshift({
          id: uid('tsk'),
          title: target.title,
          category: target.category,
          durationMin: target.durationMin,
        });
        notify();
      },
      scheduleUnscheduledTask(dateKey, taskId, startMin, durationOverride) {
        const task = state.unscheduled.find((t) => t.id === taskId);
        if (!task) return;
        state.unscheduled = state.unscheduled.filter((t) => t.id !== taskId);
        this.addBlock(dateKey, {
          title: task.title,
          category: task.category,
          startMin,
          durationMin: durationOverride || task.durationMin,
        });
      },
      addDefault(def) {
        const item = {
          id: uid('def'),
          title: def.title.trim(),
          category: def.category || 'personal',
          startMin: Math.max(0, Math.min(1435, Number(def.startMin) || 0)),
          durationMin: Math.max(5, Number(def.durationMin) || 30),
          autoApply: def.autoApply !== false,
        };
        if (!item.title) return null;
        state.defaults.push(item);
        state.defaults.sort((a, b) => a.startMin - b.startMin);
        notify();
        return item;
      },
      updateDefault(defId, patch) {
        const idx = state.defaults.findIndex((d) => d.id === defId);
        if (idx === -1) return;
        state.defaults[idx] = Object.assign({}, state.defaults[idx], patch);
        state.defaults.sort((a, b) => a.startMin - b.startMin);
        notify();
      },
      deleteDefault(defId) {
        state.defaults = state.defaults.filter((d) => d.id !== defId);
        notify();
      },
      applyDefaultToDate(dateKey, defId, startMinOverride) {
        const def = state.defaults.find((d) => d.id === defId);
        if (!def) return;
        if (!state.appliedDefaultsByDate[dateKey]) state.appliedDefaultsByDate[dateKey] = [];
        if (!state.appliedDefaultsByDate[dateKey].includes(def.id)) {
          state.appliedDefaultsByDate[dateKey].push(def.id);
        }
        this.addBlock(dateKey, {
          title: def.title,
          category: def.category,
          startMin: typeof startMinOverride === 'number' ? startMinOverride : def.startMin,
          durationMin: def.durationMin,
          defaultId: def.id,
        });
      },
      applyAllDefaultsToDate(dateKey) {
        if (!state.blocksByDate[dateKey]) state.blocksByDate[dateKey] = [];
        const existing = state.blocksByDate[dateKey];
        const existingDefaultIds = new Set(existing.map((b) => b.defaultId).filter(Boolean));
        const applied = new Set(state.appliedDefaultsByDate[dateKey] || []);

        state.defaults.forEach((def) => {
          if (!existingDefaultIds.has(def.id)) {
            existing.push({
              id: uid('blk'),
              title: def.title,
              category: def.category,
              startMin: def.startMin,
              durationMin: def.durationMin,
              done: false,
              defaultId: def.id,
            });
          }
          applied.add(def.id);
        });
        state.appliedDefaultsByDate[dateKey] = Array.from(applied);
        sortDateBlocks(dateKey);
        notify();
      },
      findSuggestedMinuteInHour(dateKey, hour) {
        const hourStart = hour * 60;
        const hourEnd = hourStart + 60;
        const blocks = state.blocksByDate[dateKey] || [];
        let cursor = hourStart;
        const overlaps = blocks
          .filter((b) => b.startMin < hourEnd && b.startMin + b.durationMin > hourStart)
          .sort((a, b) => a.startMin - b.startMin);

        for (const blk of overlaps) {
          if (blk.startMin > cursor) {
            return cursor - hourStart;
          }
          const blkEnd = blk.startMin + blk.durationMin;
          if (blkEnd > cursor) {
            cursor = blkEnd;
          }
        }
        if (cursor < hourEnd) {
          // Snap up to nearest 5m if needed
          const offset = cursor - hourStart;
          return Math.min(55, Math.ceil(offset / 5) * 5);
        }
        return 0;
      },
      findNextOpenSlotAfterNow(dateKey, durationMin) {
        const isToday = dateKey === T.getTodayKey();
        const rawStart = isToday ? Math.ceil(T.getNowMinutes() / 5) * 5 : 9 * 60;
        let cursor = Math.min(1435, Math.max(0, rawStart));
        const blocks = (state.blocksByDate[dateKey] || []).slice().sort((a, b) => a.startMin - b.startMin);

        for (const blk of blocks) {
          if (cursor + durationMin <= blk.startMin) {
            return cursor;
          }
          const blkEnd = blk.startMin + blk.durationMin;
          if (blkEnd > cursor) {
            cursor = Math.ceil(blkEnd / 5) * 5;
          }
        }
        return Math.min(1440 - Math.min(durationMin, 60), cursor);
      },
      clearDateBlocks(dateKey) {
        state.blocksByDate[dateKey] = [];
        notify();
      },
      exportJSON() {
        return JSON.stringify(state, null, 2);
      },
      importJSON(raw) {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || !parsed.blocksByDate) {
          throw new Error('Invalid backup format');
        }
        state = parsed;
        ensureDateDefaults(state.selectedDate || T.getTodayKey());
        notify();
      },
    };
  }

  global.DayGridStore = { createStore };
})(window);
