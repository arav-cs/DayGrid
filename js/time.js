(function (global) {
  'use strict';

  const pad2 = (n) => String(n).padStart(2, '0');

  function toDateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(dateKey, offset) {
    const d = parseDateKey(dateKey);
    d.setDate(d.getDate() + offset);
    return toDateKey(d);
  }

  function getTodayKey() {
    return toDateKey(new Date());
  }

  function getNowMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function formatHourLabel(hour, use24h) {
    if (use24h) return `${pad2(hour)}:00`;
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:00 ${period}`;
  }

  function formatMinutes(totalMinutes, use24h) {
    const clamped = ((totalMinutes % 1440) + 1440) % 1440;
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    if (use24h) return `${pad2(h)}:${pad2(m)}`;
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${pad2(m)} ${period}`;
  }

  function formatTimeRange(startMin, durationMin, use24h) {
    const endMin = Math.min(1440, startMin + durationMin);
    if (use24h) {
      return `${formatMinutes(startMin, true)}–${formatMinutes(endMin, true)}`;
    }
    const startStr = formatMinutes(startMin, false);
    const endStr = formatMinutes(endMin, false);
    const startPeriod = startStr.slice(-2);
    const endPeriod = endStr.slice(-2);
    if (startPeriod === endPeriod) {
      return `${startStr.slice(0, -3)}–${endStr}`;
    }
    return `${startStr}–${endStr}`;
  }

  function formatDuration(minutes) {
    if (minutes < 60) return `${minutes}m`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  function formatDateHeading(dateKey) {
    const d = parseDateKey(dateKey);
    return d.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function getDateCardParts(dateKey) {
    const d = parseDateKey(dateKey);
    return {
      weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
      day: d.getDate(),
      month: d.toLocaleDateString(undefined, { month: 'short' }),
      year: d.getFullYear(),
    };
  }

  function getWeekStripKeys(anchorKey, count) {
    const half = Math.floor(count / 2);
    const keys = [];
    for (let i = -2; i < count - 2; i++) {
      keys.push(addDays(anchorKey, i));
    }
    if (keys.length !== count) {
      keys.length = 0;
      for (let i = -half; i <= half; i++) {
        keys.push(addDays(anchorKey, i));
      }
    }
    return keys;
  }

  global.DayGridTime = {
    pad2,
    toDateKey,
    parseDateKey,
    addDays,
    getTodayKey,
    getNowMinutes,
    formatHourLabel,
    formatMinutes,
    formatTimeRange,
    formatDuration,
    formatDateHeading,
    getDateCardParts,
    getWeekStripKeys,
  };
})(window);
