/**
 * Utilitários para formatação e validação de data e horário no formato brasileiro.
 * Garante que valores impossíveis (como 33/14/2026, 24/16/2026 ou 25:99) nunca sejam aceitos.
 */

/**
 * Formata e valida a entrada de data enquanto o usuário digita ou ao carregar valores existentes.
 * Formato esperado: DD/MM/AAAA.
 * - Limita dia a 01..31 (e ajusta dinamicamente para os dias máximos do mês selecionado).
 * - Limita mês a 01..12.
 * - Limita ano a 4 dígitos.
 *
 * @param {string | null | undefined} text
 * @returns {string} Data formatada e corrigida
 */
export function formatAndValidateDateInput(text) {
  if (!text) return '';
  const digits = String(text).replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';

  let day = digits.slice(0, 2);
  let month = digits.slice(2, 4);
  let year = digits.slice(4, 8);

  if (day.length === 2) {
    let dayNum = parseInt(day, 10);
    if (dayNum > 31) day = '31';
    if (dayNum === 0) day = '01';
  }

  if (month.length === 2) {
    let monthNum = parseInt(month, 10);
    if (monthNum > 12) month = '12';
    if (monthNum === 0) month = '01';
  }

  // Se dia e mês foram informados, verifica dias reais daquele mês
  if (day.length === 2 && month.length === 2) {
    const dayNum = parseInt(day, 10);
    const monthNum = parseInt(month, 10);
    const yearNum = year.length === 4 ? parseInt(year, 10) : 2026;
    const maxDays = new Date(yearNum, monthNum, 0).getDate();
    if (dayNum > maxDays) {
      day = String(maxDays).padStart(2, '0');
    }
  }

  let formatted = day;
  if (month.length > 0) formatted += `/${month}`;
  if (year.length > 0) formatted += `/${year}`;

  return formatted;
}

/**
 * Formata e valida a entrada de horário enquanto o usuário digita.
 * Formato esperado: HH:MM.
 * - Limita hora a 00..23.
 * - Limita minuto a 00..59.
 *
 * @param {string | null | undefined} text
 * @returns {string} Horário formatado e corrigido
 */
export function formatAndValidateTimeInput(text) {
  if (!text) return '';
  const digits = String(text).replace(/\D/g, '').slice(0, 4);
  if (!digits) return '';

  let hours = digits.slice(0, 2);
  let mins = digits.slice(2, 4);

  if (hours.length === 2) {
    let hNum = parseInt(hours, 10);
    if (hNum > 23) hours = '23';
  }

  if (mins.length === 2) {
    let mNum = parseInt(mins, 10);
    if (mNum > 59) mins = '59';
  }

  let formatted = hours;
  if (mins.length > 0) formatted += `:${mins}`;

  return formatted;
}

/**
 * Valida se uma string de data é válida e completa (DD/MM/AAAA).
 *
 * @param {string} dateStr
 * @returns {boolean}
 */
export function isValidDateString(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const parts = dateStr.trim().split('/');
  if (parts.length !== 3) return false;

  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);

  if (isNaN(day) || isNaN(month) || isNaN(year)) return false;
  if (month < 1 || month > 12) return false;
  if (year < 2024 || year > 2035) return false;

  const maxDays = new Date(year, month, 0).getDate();
  return day >= 1 && day <= maxDays;
}

/**
 * Valida se uma string de horário é válida e completa (HH:MM).
 *
 * @param {string} timeStr
 * @returns {boolean}
 */
export function isValidTimeString(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return false;
  const parts = timeStr.trim().split(':');
  if (parts.length !== 2) return false;

  const hours = parseInt(parts[0], 10);
  const mins = parseInt(parts[1], 10);

  if (isNaN(hours) || isNaN(mins)) return false;
  return hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59;
}
