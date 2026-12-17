'use strict';
const $ = selector => document.querySelector(selector);
const dialog = $('#modal');
const icon = (name, size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (action,name,title,cls='square',attr='') => `<button type="button" class="${cls}" data-action="${action}" title="${escapeHTML(title)}" aria-label="${escapeHTML(title)}" ${attr}>${icon(name)}</button>`;

// Срок — календарная дата в местном часовом поясе.
const pad = n => String(n).padStart(2,'0');
const key = d => `${String(d.getFullYear()).padStart(4,'0')}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = str => new Date(str+'T12:00:00');
const today = () => key(new Date());
function shift(d,n) { const result=new Date(d); result.setDate(result.getDate()+n); return result; }
const format = (date,options) => date.toLocaleDateString('ru-RU',options);
const monthStart = d => new Date(d.getFullYear(), d.getMonth(), 1, 12);
function dateLabel(s,full=false) {
  const d=parse(s);
  if (!full && d.getFullYear()===new Date().getFullYear()) return d.getDate()+' '+['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'][d.getMonth()];
  return format(d,{day:'numeric', month:'long',year:'numeric'}).replace(' г.','');
}

function examples() {
  const rows=[
    ['Решить задачи по интегралам','Математика',-1],
    ['Сдать лабораторную работу № 3','Программирование',0],
    ['Подготовить презентацию по оптике','Физика',0],
    ['Написать эссе «My future career»','Английский язык',1],
    ['Спроектировать схему базы данных','Базы данных',2],
    ['Подготовиться к коллоквиуму','Математика',5],
    ['Разобрать алгоритмы сортировки','Программирование',-3,true],
    ['Составить конспект лекции','Физика',-2,true],
    ['Повторить времена глаголов','Английский язык',0,true]
  ];
  return rows.map(([title,subject,offset,done=false],i)=>({id:i+1,title,subject,deadline:key(shift(new Date(),offset)),done}));
}
let volatile=false;
function read(name) {
  try { return JSON.parse(localStorage.getItem('studline.'+name)); }
  catch { volatile=true; return null; }
}
function save(name,value) {
  try { localStorage.setItem('studline.'+name,JSON.stringify(value)); }
  catch { volatile=true; }
}
const initial=read('tasks') ?? examples();
save('tasks',initial);
let local=initial, config=read('server') || {url:''};
let tasks=config.url?[]:local, view='list', tab='all', order='date', query='', searchOpen=false;
let month=monthStart(new Date()), selected='', connected=false, busy=false, loading=false, error='', timer;
let dark=read('dark') || false;

function toast(message) {
  clearTimeout(timer);
  $('#toast').textContent=message;
  timer=setTimeout(()=>$('#toast').textContent='',2400);
}

// Вся связь с FastAPI сосредоточена здесь. В деморежиме сеть не используется.
async function request(path='',method='GET',body,resource='/tasks') {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  try {
    const options={method,signal:controller.signal,cache:'no-store',credentials:'omit'};
    if(body) { options.headers={'Content-Type':'application/json'}; options.body=JSON.stringify(body); }
    const response=await fetch(config.url+resource+path,options);
    // Обработка ошибок API
    if (!response.ok) {
      const reasons = resource === '/subjects' ? {
        404: 'Предмет не найден. Обновите список.',
        409: method === 'DELETE'
          ? 'Сначала перенесите задания этого предмета.'
          : 'Предмет с таким названием уже существует.',
        422: 'Введите название от 1 до 60 символов.'
      } : {
        404: 'Задание или предмет не найден. Обновите список.',
        422: 'Проверьте поля задания.'
      };

      const body = await response.json().catch(() => null);

      const message = response.status === 404 &&
        typeof body?.detail === 'string' &&
        body.detail !== 'Not Found'
        ? body.detail
        : reasons[response.status] || 'Сервер отклонил запрос.';

      throw new Error(`HTTP ${response.status}. ${message}`);
    }
    if(method==='GET') return await response.json();
  } catch(e) {
    if(e.name==='AbortError') throw new Error('Время ожидания истекло. Обновите список перед повтором.');
    if(e instanceof TypeError) throw new Error('Нет связи с API. Проверьте адрес сервера и настройки CORS.');
    if(e instanceof SyntaxError) throw new Error('Ожидался список в формате JSON.');
    throw e;
  } finally { clearTimeout(timeout); }
}
// Загрузка заданий из API или деморежима
async function loadTasks() {
  if (!config.url) {
    await loadCourses();
    tasks = local;
    error = '';
    connected = false;
    render();
    return;
  }

  loading = true;
  error = '';
  render();

  try {
    await loadCourses();
    const list = await request();

    // Проверяем формат полученных заданий
    if (
      !Array.isArray(list) ||
      new Set(list.map(t => t?.id)).size !== list.length ||
      !list.every(t =>
        t &&
        Number.isSafeInteger(t.id) &&
        typeof t.title === 'string' &&
        Number.isSafeInteger(t.subject_id) &&
        Object.hasOwn(labels, t.status) &&
        typeof t.deadline === 'string' &&
        key(parse(t.deadline)) === t.deadline
      )
    ) {
      throw new Error('Сервер вернул неверный формат заданий.');
    }

    tasks = list;
    syncTaskLabels();
    connected = true;

  } catch (e) {
    error = e.message;
    connected = false;
  } finally {
    loading = false;
    render();
  }
}
async function change(method,id,values,message,status) {
  if(busy || loading) return;
  busy=true;
  const submit=dialog.querySelector('[type=submit]');
  if(submit) submit.disabled=true;
  try {
    const before=tasks.find(t=>t.id===id);
    const previous=before && {...before};
    if(config.url) await request(id===null?'':'/'+id,method,values);
    else {
      if(method==='POST') local.push({...values,id:Date.now(),done:false});
      if(method==='PATCH') Object.assign(local.find(t=>t.id===id),values);
      if(method==='DELETE') local=local.filter(t=>t.id!==id);
      save('tasks',local);
    }
       // Сохраняем статус в браузере только в деморежиме
    if (previous && !config.url) {
      const next = status ?? (
        method === 'DELETE' || values?.done !== undefined
          ? 'new'
          : taskStatus(previous)
      );

      rememberStatus(previous, next, values);
    }
    dialog.close();
    if(method==='POST') {
      resetFilters();
      month=monthStart(parse(values.deadline));
      if(view==='calendar') selected=values.deadline;
    } else if(values?.deadline && selected) {
      selected=values.deadline; month=monthStart(parse(selected));
    }
    await loadTasks();
    if(error) error='Изменение принято. Список не обновился. '+error;
    else toast(message);
  } catch(e) {
    if(dialog.open) $('#form-error').textContent=e.message;
    else {error=e.message;toast(e.message);}
  } finally {busy=false;if(submit)submit.disabled=false;render();}
}

function resetFilters() { tab='all'; query=''; searchOpen=false; selected=''; }
function listForView() {
  const search=query.trim().toLowerCase();
  return tasks.filter(t=>(!selected || selected===t.deadline) &&
    (t.title+' '+(t.subject||'')).toLowerCase().includes(search))
    .sort((a,b)=>Number(a.done)-Number(b.done) || (order==='date'?a.deadline.localeCompare(b.deadline):a.title.localeCompare(b.title,'ru')));
}
function courseColor(subject) {
  const colors={'Математика':0,'Программирование':1,'Физика':2,'Английский язык':3,'Базы данных':4};
  return Object.hasOwn(colors,subject)?colors[subject]:[...subject].reduce((n,c)=>n+c.charCodeAt(0),0)%5;
}
function isOverdue(t) {
  if (config.url && typeof t.is_overdue === 'boolean') {
    return t.is_overdue;
  }

  return !t.done && t.deadline < today();
}
function row(t) {
  const day=t.deadline, now=today(), next=key(shift(new Date(),1));
  const when=day===now?'Сегодня':day===next?'Завтра':day===key(shift(new Date(),-1))?'Вчера':dateLabel(day);
  const state=t.done?'finished':isOverdue(t)?'late':day===now?'due':'';
  return `<li class="row ${state}" data-id="${t.id}">
    <button class="box" role="checkbox" aria-checked="${t.done}" aria-label="Статус задания «${escapeHTML(t.title)}»" data-action="toggle">${t.done?icon('Check',15):''}</button>
    <button class="details" data-action="edit">
      <span class="task-title">${escapeHTML(t.title)}</span>
      ${t.subject?`<span class="tag color${courseColor(t.subject)}">${escapeHTML(t.subject)}</span>`:''}
    </button>
    ${statusControl(t)}
    <time datetime="${day}" title="${dateLabel(day,true)}">${icon(state==='late'?'Clock3':'Calendar',15)}${when}</time>
    ${button('more','Ellipsis','Действия с заданием «'+t.title+'»','square more')}
  </li>`;
}
function renderList() {
  const list=listForView();
  const filters=[['all','Все',list.length], ...Object.entries(labels).map(([v,label])=>
    [v,v==='new'?'Новые':v==='done'?'Готово':label,list.filter(t=>taskStatus(t)===v).length])];
  const shown=list.filter(t=>tab==='all'||tab===taskStatus(t));
  $('#tabs').innerHTML=filters.map(([k,label,n])=>`<button data-action="tab" data-key="${k}" aria-pressed="${tab===k}">${label}<span>${n}</span></button>`).join('');
  $('#rows').innerHTML=shown.map(row).join('') || `<li class="empty">${icon('CalendarCheck2',36)}<b>${loading?'Загружаем задания…':error?'Список недоступен':query?'Ничего не найдено':selected?'На этот день заданий нет':tab==='done'?'Готовых заданий пока нет':tab!=='all'?'Нет заданий с этим статусом':'Заданий пока нет'}</b>
  ${loading||error?'':selected||query||tab!=='all'?'<button data-action="clear" class="link">Сбросить фильтры</button>':'<button data-action="new" class="link">Добавить задание</button>'}</li>`;
}
function taskPanel() {
  return `<section class="panel tasks" aria-label="Список заданий">
    <div class="toolbar">
      <div id="tabs"></div>
      <div class="tools">${button('search','Search','Поиск','square'+(searchOpen?' active':''))}
        <button data-action="sort" class="sort" title="Сортировка" aria-label="Сортировка">${icon('ArrowDownWideNarrow',18)}<span>${order==='date'?'По сроку':'По названию'}</span>${icon('ChevronDown',14)}</button>
      </div>
    </div>
    ${searchOpen?`<div class="search">${icon('Search',17)}<input id="query" placeholder="Поиск заданий" aria-label="Поиск заданий" value="${escapeHTML(query)}">${button('search','X','Закрыть поиск')}</div>`:''}
    ${selected?`<div class="filter">${dateLabel(selected,true)}${button('clear','X','Показать все даты')}</div>`:''}
    <ul id="rows"></ul>
  </section>`;
}
function progress() {
  const done=tasks.filter(t=>t.done).length;
  const percent=tasks.length?Math.round(done/tasks.length*100):0;
  return `<section class="progress panel" aria-label="Общий прогресс">
    <h2>Мой прогресс</h2>
    <div class="total">${done} <span>из ${tasks.length}</span></div>
    <div class="caption">Заданий выполнено</div>
    <div class="meter"><div><i style="width:${percent}%"></i></div>${percent}%</div>
  </section>`;
}
function calendar(big=false) {
  const title=format(month,{month:'long'})+' '+month.getFullYear();
  const start=shift(month,-((month.getDay()+6)%7));
  const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const cells=Math.ceil((days+(month.getDay()+6)%7)/7)*7;
  const groups=new Map();
  for(const t of tasks) {
    if(!groups.has(t.deadline)) groups.set(t.deadline,[]);
    groups.get(t.deadline).push(t);
  }
  let html=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('');
  for(let i=0;i<cells;i++){
    const d=shift(start,i), k=key(d), list=groups.get(k)||[], active=list.filter(t=>!t.done);
    const cls=[k===today()?'today':'',k===selected?'picked':'',month.getMonth()!==d.getMonth()?'muted':'',active.length?(active.some(isOverdue)?'overdue':'pending'):list.length?'complete':''].join(' ');
    const labels=big?list.slice(0,2).map(t=>`<small class="${t.done?'crossed':''} color${courseColor(t.subject||'')}">${escapeHTML(t.title)}</small>`).join('')+(list.length>2?`<em>+${list.length-2}</em>`:''):'';
    html+=`<button data-action="day" data-date="${k}" aria-pressed="${selected===k}" aria-label="${dateLabel(k,true)}, заданий ${list.length}" class="${cls}"><span>${d.getDate()}</span>${labels}</button>`;
  }
  return `<section class="panel calendar ${big?'big':''}" aria-label="Календарь сроков">
    <div class="month"><h2>${title}</h2><div>${button('prev','ChevronLeft','Предыдущий месяц')}${button('next','ChevronRight','Следующий месяц')}</div></div>
    <div class="grid">${html}</div>
    <div class="cal-foot"><span><i></i>Задания</span><span><i></i>Просрочено</span><button class="link" data-action="today">Сегодня</button></div>
  </section>`;
}
function render() {
  document.documentElement.classList.toggle('dark',dark);
  $('#nav').innerHTML=[['list','Задания','ListChecks'],['calendar','Календарь','CalendarDays'],['subjects','Предметы','BookOpen']].map(([k,label,img])=>
    `<button data-action="${k}" aria-pressed="${view===k}">${icon(img,20)}${label}</button>`).join('');
  $('#options').innerHTML=`${config.url?button('refresh','RotateCw','Обновить список'):''}
    <button class="source" data-action="settings" title="Источник данных">${icon(config.url?(connected?'Cloud':'WifiOff'):'Database',16)}${config.url?(loading?'Загрузка':connected?'API':'Нет связи'):'Деморежим'}${icon('ChevronDown',14)}</button>
    ${button('theme',dark?'Sun':'Moon',dark?'Светлая тема':'Тёмная тема')}`;
  const subjectsView=view==='subjects';
  const notice=subjectsView?courseError:error||courseError;
  $('#page-title').textContent=subjectsView?'Предметы':view==='list'?'Мои задания':'Календарь';
  $('#add').innerHTML=icon('Plus',21)+(subjectsView?'Добавить предмет':'Добавить задание');
  $('#add').disabled=loading||busy||Boolean(config.url&&(subjectsView?courseError:!connected));
  $('#notice').innerHTML=notice?`${icon('CircleAlert')}<span>${escapeHTML(notice)}</span><button class="link" data-action="refresh">Обновить</button>`:volatile?'Браузер запретил сохранение. Данные могут исчезнуть при закрытии страницы.':'';
  if(subjectsView){ $('#view').innerHTML=subjectPanel(); return; }
  $('#view').innerHTML=view==='list'?`<div class="layout">${taskPanel()}<aside>${progress()}${calendar()}</aside></div>`:`${calendar(true)}${taskPanel()}`;
  renderList();
}


// Формы используют стандартный dialog: Escape закрывает окно, Tab остаётся внутри.
function form(title,fields,submit,onSave,danger=false) {
  dialog.innerHTML=`<form><div class="modal-top"><h2 id="modal-heading">${title}</h2>${button('close','X','Закрыть')}</div>
    ${fields}<div id="form-error" role="alert"></div>
    <div class="actions"><button type="button" class="secondary" data-action="close">Отмена</button>
    <button type="submit" class="primary ${danger?'danger':''}">${submit}</button></div></form>`;
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(!busy) onSave(new FormData(e.target));
  };
  if(!dialog.open) dialog.showModal();
}
// Создание и редактирование задания
function edit(t) {
  // Проверяем наличие предметов в режиме API
  if (config.url && !courses.length) {
    view = 'subjects';
    resetFilters();
    render();

    if (!courseError) {
      toast('Сначала добавьте предмет.');
    }

    return;
  }

  const field = courseField(t);

  form(
    t ? 'Изменить задание' : 'Новое задание',
    `
    <label>Название
      <input autofocus required maxlength="200" name="title"
        placeholder="Что нужно сделать?"
        value="${escapeHTML(t?.title ?? '')}">
    </label>

    ${field}

    <label>Срок сдачи
      <input name="deadline" type="date"
        min="0001-01-01" max="9999-12-31"
        required value="${t?.deadline || selected || today()}">
    </label>`,
    t ? 'Сохранить' : 'Добавить',
    data => {
      const values = {
        title: data.get('title').trim(),
        deadline: data.get('deadline')
      };

      if (!values.title) {
        $('#form-error').textContent = 'Введите название задания.';
        return;
      }

      // В режиме API передаём ID предмета
      if (config.url) {
        values.subject_id = Number(data.get('subject_id'));
      } else {
        values.subject = data.get('subject').trim();
      }

      change(
        t ? 'PATCH' : 'POST',
        t?.id ?? null,
        values,
        t ? 'Изменения сохранены' : 'Задание добавлено'
      );
    }
  );
}
function settings() {
  const base=location.protocol.startsWith('http')?location.origin:'http://127.0.0.1:8000';
  form('Источник данных',`
    <label class="radio"><input type="radio" name="source" value="demo" ${config.url?'':'checked'}>Деморежим</label>
    <p>Задания сохраняются в этом браузере. При переключении на API они останутся здесь.</p>
    <label class="radio"><input type="radio" name="source" value="api" ${config.url?'checked':''}>Сервер FastAPI</label>
    <fieldset id="api-fields" ${config.url?'':'disabled'}>
      <label>Адрес API без /tasks<input type="url" name="url" required value="${escapeHTML(config.url||base)}"></label>
      <p>В этом режиме задания читаются и сохраняются только на выбранном сервере.</p>
    </fieldset>`,'Применить',data=>{
    let url='';
    if(data.get('source')==='api'){
      const u=new URL(data.get('url'));
      if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash){
        $('#form-error').textContent='Укажите HTTP или HTTPS адрес без логина, параметров и якоря.';return;
      }
      url=u.href.replace(/\/+$/,'');
    }
    config={url};
    save('server',config); dialog.close(); resetFilters(); tasks=[]; connected=false; loadTasks();
  });
  dialog.querySelectorAll('[name=source]').forEach(r=>r.onchange=()=>$('#api-fields').disabled=r.value!=='api');
}
function menu(anchor,t) {
  const box=document.createElement('div');
  box.id='menu';
  if(t) box.dataset.id=t.id;
  const items=t?[['edit','Pencil','Изменить'],['delete','Trash2','Удалить']]:[['date','Calendar','По сроку'],['alphabet','ArrowUpDown','По названию']];
  box.innerHTML=items.map(([action,img,label])=>`<button data-action="${action}">${icon(img,16)}${label}${order===action?icon('Check',15):''}</button>`).join('');
  document.body.append(box);
  const r=anchor.getBoundingClientRect();
  box.style.left=Math.max(8,r.right-box.offsetWidth)+'px';
  box.style.top=(r.bottom+box.offsetHeight+12>innerHeight?r.top-box.offsetHeight-6:r.bottom+6)+'px';
  box.querySelector('button').focus({preventScroll:true});
  box.anchor=anchor;
}
const hideMenu=()=>$('#menu')?.remove();
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('#menu')) {$('#menu').anchor.focus();hideMenu();}
    else if(!dialog.open&&searchOpen){searchOpen=false;query='';render();}
  }
});
window.addEventListener('resize',hideMenu);
window.addEventListener('scroll',hideMenu);
document.addEventListener('input',e=>{
  if(e.target.id==='query'){ query=e.target.value; renderList(); }
});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');
  const id=btn?.closest('[data-id]')?.dataset.id;
  const t=id!==undefined?tasks.find(x=>x.id===Number(id)):null;
  const same=btn && $('#menu')?.anchor===btn;
  hideMenu();
  if(!btn || same) return;
  e.preventDefault();
  const action=btn.dataset.action;
  if(busy||loading) return;
  switch(action) {
    case 'home': case 'list': case 'calendar':
      view=action==='calendar'?'calendar':'list';resetFilters();month=monthStart(new Date());break;
    case 'theme': dark=!dark;save('dark',dark);break;
    case 'refresh':return loadTasks();
    case 'settings':return settings();
    case 'close':return dialog.close();
    case 'subjects':view='subjects';resetFilters();return loadTasks();
    case 'rename-course':case 'remove-course': {
      const c=courses.find(x=>x.id===Number(btn.closest('[data-course]').dataset.course));
      return courseDialog(c,action==='remove-course');
    }
    case 'new':return view==='subjects'?courseDialog(null):edit(null);
    case 'edit':return edit(t);
    case 'sort':case 'more':return menu(btn,t);
    case 'date':case 'alphabet':order=action;break;
    case 'tab':tab=btn.dataset.key;renderList();return;
    case 'search':
      searchOpen=!searchOpen;query='';render();$('#query')?.focus();return;
    case 'clear':resetFilters();break;
        // Изменение статуса через галочку выполнения
    case 'toggle': {
      const values = config.url
        ? {status: t.done ? 'new' : 'done'}
        : {done: !t.done};

      return change('PATCH', t.id, values,
        t.done ? 'Задание снова в новых' : 'Задание выполнено');
    }
    case 'delete':
      return form('Удалить задание?',`<p class="question">«${escapeHTML(t.title)}»</p><p>Это действие нельзя отменить.</p>`,'Удалить',()=>change('DELETE',t.id,null,'Задание удалено'),true);
    case 'prev':case 'next':
      month.setMonth(month.getMonth()+(action==='next'?1:-1));selected='';break;
    case 'day':case 'today': {
      const day=action==='today'?today():btn.dataset.date;
      const clear=selected===day && action!=='today';
      resetFilters();selected=clear?'':day;month=monthStart(parse(day));
      render();
      if(view==='calendar'||innerWidth<=820) $('.tasks').scrollIntoView({block:'start'});
      return;
    }
  }
  render();
});
let lastDate=today();
function updateDate() {
  if (lastDate !== today()) {
    lastDate = today();

    if (config.url) {
      loadTasks();
    } else {
      render();
    }
  }
}
setInterval(updateDate,60000);
window.addEventListener('focus',updateDate);
