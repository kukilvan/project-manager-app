// All projects list plus the create and edit project forms.
// Reads projects from store.js and writes through repo (saveProject, createProject); new projects open the wizard from wizard.js.
import { withCreatorGuide } from '../tour/index.js';
import { projectWizard } from './wizard.js';
import { h, formModal, confirmDialog, toast } from '../ui.js';
import { state, liveProjects, archivedProjects, deletedProjects, currentProject, setCurrentProject, getRepo } from '../store.js';
import { purgeDate, wiringStdOf } from '../../domain/index.js';

const PROJECT_FIELDS = () => [
  { key: 'name', label: 'Название проекта', required: true, hint: 'Например: Mega Or' },
  { key: 'contractor', label: 'Подрядчик', hint: 'Попадает в шапку отчёта' },
  { key: 'object', label: 'Объект' },
  { key: 'helper', label: 'Помощник по умолчанию', hint: 'Пусто или «сам» — в отчёт будет «сам»' },
  { key: 'nameHe', label: 'Название (иврит)' },
  { key: 'objectHe', label: 'Объект (иврит)' },
  { key: 'helperHe', label: 'Помощник (иврит)' },
  { key: 'oneOff', label: 'Разовый выезд (объект указывается в каждом дне)', type: 'checkbox' },
  { key: 'note', label: 'Примечание', type: 'textarea' },
];

export function projectForm(existing, ui) {
  const repo = getRepo();
  const isNew = !existing;
  const fields = PROJECT_FIELDS();
  const open = currentProject();   // a new project starts with the helper of the project that is open now
  if (!isNew) {
    fields.push({ key: 'wiringStd', label: 'Текен хивута', type: 'select', noEmpty: true, options: ['B', 'A'].map((v) => ({ value: v, label: v })), hint: 'Цвета проводов в окне «Ошибка»' },
      { key: 'active', label: 'Проект активен', type: 'checkbox' });
  }
  formModal({
    title: isNew ? 'Новый проект' : 'Редактировать проект',
    fields, values: isNew ? { helper: open?.helper || '', helperHe: open?.helperHe || '' } : { ...existing, wiringStd: wiringStdOf(existing) },
    submitLabel: isNew ? 'Создать' : 'Сохранить',
    extra: isNew || !repo.isCreator(existing) ? [] : [{ label: '📦 В архив', onClick: async () => {
      if (!(await confirmDialog(`Убрать проект «${existing.name}» в архив? Он пропадёт из списка, все данные сохранятся. Вернуть можно в «Все проекты» → «Архив».`, { yes: 'В архив' }))) return false;
      repo.saveProject(existing.id, { archived: true, archivedAt: Date.now(), archivedBy: repo.by.uid });
      toast('Проект в архиве'); return true;
    } }, { label: 'Удалить', kind: 'danger', onClick: async () => {
      if (!(await confirmDialog(`Удалить проект «${existing.name}»? Данные хранятся ещё год, до этого проект можно вернуть («Все проекты» → «Удалённые»). Если проект просто не нужен сейчас, лучше «В архив».`, { yes: 'Удалить', danger: true }))) return false;
      repo.saveProject(existing.id, { deleted: true, deletedAt: Date.now(), deletedBy: repo.by.uid });
      toast('Проект удалён'); return true;
    } }],
    onSubmit: (v) => {
      if (isNew) {
        const pid = repo.createProject({ ...v, oneOff: !!v.oneOff });
        setCurrentProject(pid, { pending: true });
        ui.go('project'); toast('Проект создан');
      } else {
        repo.saveProject(existing.id, { ...v, oneOff: !!v.oneOff });
        toast('Сохранено');
      }
    },
  });
}

export function projectsView(ui) {
  const list = liveProjects().sort((a, b) => (b.lastWorkDate || b.createdAt || 0) - (a.lastWorkDate || a.createdAt || 0));
  const cur = currentProject();
  return h('div', {},
    h('div', { class: 'btns' }, h('button', { onclick: () => withCreatorGuide(() => projectWizard(ui)) }, '➕ Новый проект')),
    list.length ? h('div', { class: 'card', style: { marginTop: '12px', padding: 0 } },
      list.map((p) => h('div', { class: 'item', onclick: () => { setCurrentProject(p.id); ui.go('project'); } },
        h('div', { class: 'name' }, p.name, h('div', { class: 'sub' }, [p.contractor, p.object].filter(Boolean).join(' · ') || '—')),
        p.active === false ? h('span', { class: 'pill' }, 'не активен') : null,
        cur?.id === p.id ? h('span', { class: 'pill ok' }, 'текущий') : null)))
      : h('div', { class: 'empty' }, 'Проектов пока нет. Создайте первый.'),
    sideList(`📦 Архив`, archivedProjects(), (p) => `В архиве с ${dateOf(p.archivedAt)}`, (p) => repo().saveProject(p.id, { archived: false, archivedAt: null, archivedBy: null }), 'Проект возвращён из архива'),
    sideList('🗑 Удалённые проекты', deletedProjects(), (p) => (p.deletedAt ? `Удалится навсегда ${dateOf(purgeDate(p.deletedAt))}` : 'Удалён'), (p) => repo().saveProject(p.id, { deleted: false, deletedAt: null, deletedBy: null }), 'Проект возвращён'));
}

const repo = () => getRepo();
const dateOf = (ms) => (ms ? new Date(ms).toLocaleDateString('ru-RU') : '—');
// Collapsed list of projects that are not in the main list (archived, deleted) with a «Вернуть» button
function sideList(title, list, subOf, restore, doneText) {
  if (!list.length) return null;
  return h('details', { class: 'card', style: { marginTop: '12px', padding: '10px 14px' } },
    h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, `${title} (${list.length})`),
    list.map((p) => h('div', { class: 'item', style: { padding: '8px 0' } },
      h('div', { class: 'name' }, p.name, h('div', { class: 'sub' }, subOf(p))),
      repo().isCreator(p) ? h('button', { class: 'sec', onclick: () => { restore(p); toast(doneText); } }, 'Вернуть') : h('small', { class: 'mut' }, 'вернуть может создатель'))));
}
