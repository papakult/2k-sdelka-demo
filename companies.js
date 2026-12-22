'use strict';
const Projects={
 so:{'Альпика Групп':['Olivia','Новая Альпика','Альпийский квартал','Покровский парк','Курортный']},
 kr:{
  'ИНСИТИ':['Образцово','Эндемик','Новая Елизаветка','Сюжеты'],
  'СК Семья':['Все Свои VIP','Друзья','Тёплые края'],
  'DOGMA':['Самолёт','Самолёт 7','DOGMA Парк','Парк Победы 2','Грейд','Ридз','Парк Победы 3']
 }
};
// Editable illustrations only. A template never sets a property price or a bank rate.
const Examples=[
 {city:'so',company:'AVA Group',caption:'70% сразу, остаток за 6 месяцев',months:6,pct:70,
  note:'На сайте указан взнос от 70% и срок от 2 до 6 месяцев. В примере остаток распределен поровну.',
  url:'https://avadom.ru/sochi/howbuy/plan/'},
 {city:'so',company:'Альпика Групп',project:'Olivia',caption:'Два размера платежа и остаток',months:18,pct:35,style:'staged',first:50000,later:100000,change:6,
  note:'Взнос 35%, полгода по 50 000 ₽, затем по 100 000 ₽. У застройщика указаны разные даты последнего платежа. Здесь 18 месяцев для примера. Уточните срок до расчета.',
  url:'https://alpika-group.ru/akcii/otpusk-ne-zamenit-zhizn-u-morya'},
 {city:'kr',company:'ИНСИТИ',caption:'20% сразу, 60 равных платежей',months:60,pct:20,
  note:'Пример с минимальным взносом 20% и равными платежами на пять лет. Доступность рассрочки зависит от дома и очереди.',
  url:'https://incitystroy.ru/howtobuy/rassrochka'},
 {city:'kr',company:'DOGMA',caption:'Без взноса с наценкой 5%',months:60,pct:0,markup:5,
  note:'Пример на 5 лет для отдельных квартир. При взносе от 0 до 19,9% застройщик указывает наценку 5%. Здесь платежи равные. При изменении взноса проверьте наценку вручную.',
  url:'https://dogma.ru/stocks/Rassrochka_na_kvartiru_do_5_let_s_pervonachalnym_vznosom_ot_0_'},
 {city:'kr',company:'СК Семья',caption:'Взнос в два этапа, 18 месяцев',months:18,pct:30,style:'split',delay:3,nextPct:20,markup:3,
  note:'Пример для квартиры без обременения. К цене добавлено 3%. В день покупки вносите 30%, еще 20% в третьем месяце, затем 15 равных платежей.',
  url:'https://family-yug.ru/aktsii/rassrochka-ot-zastroyshchika-do-24-mesyatsev/'}
];
