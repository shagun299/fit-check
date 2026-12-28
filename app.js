(() => {
  "use strict";

  const STORAGE_KEY = "fitcheck-data-v1";
  let lastAIUndo = null;
  const STARTER = {
    profile: { name: "", height: "165", currentWeight: "66", goal: "Body recomposition", unit: "kg" },
    targets: { calories: 2000, protein: 120, carbs: 220, fat: 65, water: 2500 },
    meals: [], workouts: [], weighIns: [], waterByDate: {}, reminders: [],
    routines: [], savedMeals: [], customFoods: [], plannedMeals: [], measurements: [], progressPhotos: [],
    favoriteFoods: [], activeWorkout: null,
    workoutPlanner: {config:{experience:"beginner",goal:"Body recomposition",sessionMinutes:60,splitStyle:"custom",trainingDays:["Monday","Tuesday","Friday","Saturday"],dayMuscles:{Monday:"Back",Tuesday:"Chest",Friday:"Legs",Saturday:"Shoulders"},equipment:["machine","dumbbell","barbell","cable","smith","bench","bodyweight"]},activePlan:null},
    habitChecks: {}, theme: "forest"
  };

  const FOOD_LIBRARY = window.FITCHECK_FOOD_LIBRARY || [
    {id:"roti",name:"Whole-wheat roti",serving:"1 medium",calories:110,protein:3.2,carbs:22,fat:1.2},
    {id:"rice",name:"Cooked rice",serving:"150 g",calories:195,protein:4,carbs:43,fat:0.4},
    {id:"dal",name:"Cooked dal",serving:"150 g",calories:160,protein:9,carbs:24,fat:3.5},
    {id:"milk",name:"Cow milk",serving:"250 ml",calories:150,protein:8,carbs:12,fat:8},
    {id:"banana",name:"Banana",serving:"1 medium",calories:105,protein:1.3,carbs:27,fat:0.4},
    {id:"egg",name:"Boiled egg",serving:"1 large",calories:72,protein:6.3,carbs:0.4,fat:4.8},
    {id:"curd",name:"Plain curd",serving:"200 g",calories:122,protein:7,carbs:9,fat:6},
    {id:"chana",name:"Roasted chana",serving:"30 g",calories:120,protein:6,carbs:18,fat:2},
    {id:"paneer",name:"Paneer",serving:"100 g",calories:265,protein:18,carbs:4,fat:20},
    {id:"soya",name:"Soya chunks (dry)",serving:"50 g",calories:173,protein:26,carbs:17,fat:0.5},
    {id:"oats",name:"Rolled oats",serving:"40 g",calories:154,protein:5,carbs:27,fat:3},
    {id:"peanuts",name:"Peanuts",serving:"30 g",calories:170,protein:7,carbs:5,fat:15},
    {id:"apple",name:"Apple",serving:"1 medium",calories:95,protein:0.5,carbs:25,fat:0.3},
    {id:"veg",name:"Mixed vegetables",serving:"150 g",calories:80,protein:3,carbs:12,fat:2},
    {id:"bread",name:"Whole-wheat bread",serving:"2 slices",calories:160,protein:6,carbs:28,fat:2},
    {id:"shake",name:"Banana milk shake",serving:"300 ml",calories:270,protein:10,carbs:43,fat:7}
  ];

  const COACH_NOTES = [
    {title:"Progress loves consistency",text:"A normal workout done regularly beats a perfect workout you keep postponing."},
    {title:"Protein, spread through the day",text:"Include a useful protein source in each main meal. Eggs, dal, curd, paneer and soya all count."},
    {title:"Warm up with purpose",text:"Give your first five to ten minutes to easy movement and lighter practice sets."},
    {title:"Add weight only when form is ready",text:"Own the reps first. Increase load in small steps when every set stays controlled."},
    {title:"Water is part of the plan",text:"Sip throughout the day, and drink a little more around sweaty training sessions."},
    {title:"Sleep is training too",text:"Your recovery routine matters. Keep a regular bedtime and make room for enough sleep."},
    {title:"Track the small wins",text:"One extra rep, steadier technique or a more consistent week is meaningful progress."},
    {title:"Build a balanced plate",text:"Pair grains with pulses, vegetables and a protein-rich food to make meals more satisfying."},
    {title:"Rest between hard sets",text:"Take enough rest to repeat strong, controlled reps instead of rushing every set."},
    {title:"Use your food portions",text:"Food-library values are estimates. Your bowl, roti size and cooking oil can change the total."},
    {title:"Don't chase soreness",text:"A workout can be effective without leaving you sore. Watch strength and consistency instead."},
    {title:"Keep a simple routine",text:"A plan you can repeat on busy days is more useful than a complicated plan you rarely follow."},
    {title:"Fibre helps your meals",text:"Add fruits, vegetables, beans or whole grains across the day for fibre and micronutrients."},
    {title:"Progress is not a straight line",text:"Daily weight naturally moves around. Compare similar conditions and look at the longer trend."},
    {title:"Keep reps controlled",text:"Use a steady tempo and a comfortable range of motion. Don't sacrifice technique for speed."},
    {title:"Prepare your next meal",text:"A little planning makes it easier to meet your nutrition goals when the day gets busy."},
    {title:"Choose recovery over ego",text:"Sharp pain is a stop signal. Reduce the load, adjust the movement or take a rest day."},
    {title:"Make every set count",text:"Focus on the target muscle, stable posture and a repeatable range of motion."},
    {title:"Consistency beats extremes",text:"You don't need a perfect day. Return to your usual habits at the next meal or session."},
    {title:"Review the week, not one day",text:"Look at your weekly workouts, protein average and water trend to decide what to improve next."}
  ];
  let coachNoteIndex = 0;

  const EXERCISE_LIBRARY = {
    Chest:["Barbell bench press","Incline dumbbell press","Decline bench press","Cable chest fly","Push-ups"],
    Back:["Lat pulldown","Seated cable row","One-arm dumbbell row","Chest-supported row","Back extension"],
    Shoulders:["Seated shoulder press","Dumbbell lateral raise","Rear-delt fly","Front raise","Face pull"],
    Biceps:["Barbell curl","Alternating dumbbell curl","Hammer curl","Incline dumbbell curl","Cable curl"],
    Triceps:["Rope pushdown","Overhead cable extension","Skull crusher","Close-grip bench press","Dumbbell kickback"],
    Legs:["Barbell squat","Leg press","Romanian deadlift","Leg extension","Leg curl"],
    Core:["Plank","Cable crunch","Hanging knee raise","Reverse crunch","Dead bug"]
  };

  let state = loadState();
  let currentPage = "dashboard";
  let workoutHistoryShowAll = false;
  let workoutInsightsOpen = false;

  let calendarOffset = 0;
  let restRemaining = 90;
  let restPreset = 90;
  let restEndAt = 0;
  let restInterval = null;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  const THEME_OPTIONS = [
    {id:"forest",name:"Forest Night",description:"Original charcoal with fresh lime accents",mode:"dark"},
    {id:"midnight",name:"Midnight",description:"Deep navy with electric blue accents",mode:"dark"},
    {id:"ocean",name:"Ocean Breeze",description:"Dark teal with crisp aqua accents",mode:"dark"},
    {id:"snow",name:"Snow White",description:"Bright white with cool slate accents",mode:"light"},
    {id:"lavender",name:"Lavender",description:"Soft lilac surfaces with violet accents",mode:"light"},
    {id:"rose",name:"Rose Quartz",description:"Warm blush surfaces with berry accents",mode:"light"}
  ];
  function normalizeTheme(value) {
    const legacy=value==="dark"?"forest":value==="light"?"snow":value;
    return THEME_OPTIONS.some(option=>option.id===legacy)?legacy:"forest";
  }
  function themeOption(value) { return THEME_OPTIONS.find(option=>option.id===normalizeTheme(value))||THEME_OPTIONS[0]; }
  function cycleTheme() {
    const current=normalizeTheme(state.theme),index=THEME_OPTIONS.findIndex(option=>option.id===current);
    state.theme=THEME_OPTIONS[(index+1)%THEME_OPTIONS.length].id;
    saveState();render();toast("Theme changed to "+themeOption(state.theme).name+".");
  }
  function normaliseWorkoutPlanner(value) {
    const defaults=clone(STARTER.workoutPlanner),incoming=value&&typeof value==="object"?value:{};
    const validDays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
    const validEquipment=["machine","dumbbell","barbell","cable","smith","bench","bodyweight"];
    const rawPlan=incoming.activePlan&&Array.isArray(incoming.activePlan.weeks)?incoming.activePlan:null;
    const activePlan=rawPlan?{...rawPlan,weeks:rawPlan.weeks.filter(week=>week&&typeof week==="object").map(week=>({
      ...week,
      days:(Array.isArray(week.days)?week.days:[]).filter(day=>day&&typeof day==="object").map(day=>({
        ...day,
        exercises:(Array.isArray(day.exercises)?day.exercises:[]).filter(exercise=>exercise&&typeof exercise==="object").map(exercise=>{
          const rawSets=Number(exercise.sets),sets=Number.isFinite(rawSets)&&rawSets>0?Math.min(12,rawSets):3;
          return {...exercise,name:String(exercise.name||"Exercise").slice(0,70),sets,muscle:String(exercise.muscle||day.focus||"Full body")};
        })
      }))
    }))}:null;
    const rawConfig=incoming.config&&typeof incoming.config==="object"?incoming.config:{};
    return {
      ...defaults,...incoming,
      config:{
        ...defaults.config,...rawConfig,
        trainingDays:Array.isArray(rawConfig.trainingDays)?rawConfig.trainingDays.filter(day=>validDays.includes(day)):defaults.config.trainingDays.slice(),
        equipment:Array.isArray(rawConfig.equipment)?rawConfig.equipment.filter(item=>validEquipment.includes(item)):defaults.config.equipment.slice(),
        dayMuscles:rawConfig.dayMuscles&&typeof rawConfig.dayMuscles==="object"&&!Array.isArray(rawConfig.dayMuscles)?{...defaults.config.dayMuscles,...rawConfig.dayMuscles}:{...defaults.config.dayMuscles}
      },
      activePlan
    };
  }
  function normaliseWorkoutHistory(value) {
    if(!Array.isArray(value))return [];
    return value.filter(workout=>workout&&typeof workout==="object"&&!Array.isArray(workout)).map((workout,index)=>{
      const duration=Number(workout.duration);
      return {
        ...workout,
        id:String(workout.id||"legacy-workout-"+index),
        name:String(workout.name||"Workout").slice(0,60),
        muscle:String(workout.muscle||"Training"),
        date:/^\\d{4}-\\d{2}-\\d{2}$/.test(String(workout.date||""))?String(workout.date):dateKey(),
        duration:Number.isFinite(duration)?Math.max(0,Math.min(600,duration)):0,
        exercises:(Array.isArray(workout.exercises)?workout.exercises:[]).filter(exercise=>exercise&&typeof exercise==="object"&&!Array.isArray(exercise)).map(exercise=>({
          ...exercise,
          name:String(exercise.name||"Exercise").slice(0,70),
          setDetails:Array.isArray(exercise.setDetails)?exercise.setDetails.filter(set=>set&&typeof set==="object"&&!Array.isArray(set)):exercise.setDetails
        }))
      };
    });
  }
  function normaliseActiveWorkout(value) {
    if(!value||typeof value!=="object"||!Array.isArray(value.exercises))return null;
    const toNumber=(input,fallback=0)=>{const parsed=Number(input);return Number.isFinite(parsed)?parsed:fallback;};
    const bounded=(input,min,max,fallback=0)=>Math.min(max,Math.max(min,toNumber(input,fallback)));
    const exercises=value.exercises.filter(exercise=>exercise&&typeof exercise==="object"&&!Array.isArray(exercise)).map(exercise=>{
      let rawSets=Array.isArray(exercise.sets)?exercise.sets:Array.isArray(exercise.setDetails)?exercise.setDetails:[];
      if(!rawSets.length){
        const reps=String(exercise.reps||"12").split(/[\\/,]/).map(item=>toNumber(item.trim(),0)).filter(Boolean);
        const count=Math.max(1,Math.min(12,toNumber(exercise.sets,3)||3));
        rawSets=Array.from({length:count},(_,index)=>({reps:reps[index]||reps[reps.length-1]||12,weight:toNumber(exercise.load),done:false}));
      }
      const sets=rawSets.filter(set=>set&&typeof set==="object"&&!Array.isArray(set)).slice(0,30).map(set=>({
        reps:bounded(set.reps,1,200,12),
        weight:bounded(set.weight,0,500,0),
        rpe:bounded(set.rpe,0,10,0),
        done:Boolean(set.done)
      }));
      return {...exercise,name:String(exercise.name||"Exercise").slice(0,70),sets};
    }).filter(exercise=>exercise.sets.length);
    if(!exercises.length)return null;
    return {
      ...value,
      name:String(value.name||"Training session").slice(0,60),
      muscle:String(value.muscle||"Full body"),
      startedAt:toNumber(value.startedAt,Date.now())||Date.now(),
      date:/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value.date||""))?String(value.date):dateKey(),
      exercises
    };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(STARTER);
      const parsed = JSON.parse(raw);
      return {
        ...clone(STARTER), ...parsed,
        profile: (()=>{const p={...STARTER.profile,...(parsed.profile||{})};if(!String(p.height||"").trim())p.height=STARTER.profile.height;if(!String(p.currentWeight||"").trim())p.currentWeight=p.unit==="lb"?"145.5":STARTER.profile.currentWeight;return p;})(),
        targets: {...STARTER.targets,...(parsed.targets || {})},
        meals: Array.isArray(parsed.meals) ? parsed.meals : [],
        workouts: normaliseWorkoutHistory(parsed.workouts),
        activeWorkout: normaliseActiveWorkout(parsed.activeWorkout),
        weighIns: Array.isArray(parsed.weighIns) ? parsed.weighIns : [],
        waterByDate: parsed.waterByDate || {},
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        routines: Array.isArray(parsed.routines) ? parsed.routines : [],
        workoutPlanner: normaliseWorkoutPlanner(parsed.workoutPlanner),
        savedMeals: Array.isArray(parsed.savedMeals) ? parsed.savedMeals : [],
        customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
        plannedMeals: Array.isArray(parsed.plannedMeals) ? parsed.plannedMeals : [],
        measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
        progressPhotos: Array.isArray(parsed.progressPhotos) ? parsed.progressPhotos : [],
        habitChecks: parsed.habitChecks && typeof parsed.habitChecks === "object" ? parsed.habitChecks : {},
        theme: normalizeTheme(parsed.theme)
      };
    } catch (error) {
      console.warn("FitCheck could not read saved data.",error);
      return clone(STARTER);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
      if(window.FitCheckCloud && window.FitCheckCloud.queueSync) window.FitCheckCloud.queueSync();
      return true;
    } catch (error) {
      toast("Could not save. Export a backup and check browser storage.");
      return false;
    }
  }

  const $ = (selector,root=document) => root.querySelector(selector);
  const $$ = (selector,root=document) => Array.from(root.querySelectorAll(selector));
  const num = value => { const n=Number(value); return Number.isFinite(n)?n:0; };
  const round = value => Math.round(num(value)*10)/10;
  const clamp = (value,min=0,max=100) => Math.min(max,Math.max(min,value));
  const safe = value => String(value ?? "").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const makeId = () => window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now())+Math.random().toString(16).slice(2);

  function dateKey(date=new Date()) {
    return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
  }
  function dateFromKey(key) {
    const p=String(key||"").split("-").map(Number);
    return new Date(p[0]||2000,(p[1]||1)-1,p[2]||1);
  }
  function prettyDate(key,options={day:"numeric",month:"short"}) {
    return key ? dateFromKey(key).toLocaleDateString("en-IN",options) : "Today";
  }
  function todayMeals() { return state.meals.filter(x=>x.date===dateKey()); }
  function todayWorkouts() { return state.workouts.filter(x=>x.date===dateKey()); }
  function nutritionTotals(items) {
    return items.reduce((t,x)=>{t.calories+=num(x.calories);t.protein+=num(x.protein);t.carbs+=num(x.carbs);t.fat+=num(x.fat);return t;},{calories:0,protein:0,carbs:0,fat:0});
  }
  function statCard(label,value,unit,foot,symbol) {
    return "<article class='stat-card'><div class='stat-top'><span>"+label+"</span><span class='stat-symbol'>"+symbol+"</span></div><div class='stat-value'>"+value+" <small>"+unit+"</small></div><div class='stat-foot'>"+foot+"</div></article>";
  }
  function emptyState(icon,title,copy,actionLabel,action) {
    return "<div class='empty-state'><div class='empty-icon'>"+icon+"</div><strong>"+title+"</strong><span>"+copy+"</span>"+(actionLabel?"<div style='margin-top:13px'><button class='btn btn-secondary btn-small' data-action='"+action+"'>"+actionLabel+"</button></div>":"")+"</div>";
  }
  function macroRow(label,current,target,kind,unit) {
    const pct=target>0?clamp(current/target*100):0;
    return "<div class='macro-row'><div class='macro-info'><span class='macro-name'><i class='macro-dot "+kind+"'></i>"+label+"</span><strong>"+round(current)+"<small> / "+target+" "+unit+"</small></strong></div><div class='progress-track'><div class='progress-fill "+kind+"' style='width:"+pct+"%'></div></div></div>";
  }
  function toast(message) {
    const node=document.createElement("div");
    node.className="toast";node.textContent=message;
    $("#toast-region").appendChild(node);
    setTimeout(()=>node.remove(),2800);
  }
  let modalReturnFocus=null;
  function openModal(title,content,eyebrow="QUICK ADD") {
    const backdrop=$("#modal-backdrop");
    if(backdrop.hidden)modalReturnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    $("#modal-title").textContent=title;$("#modal-eyebrow").textContent=eyebrow;
    $("#modal-body").innerHTML=content;backdrop.hidden=false;document.body.style.overflow="hidden";
    const first=$("input:not([type=hidden]),select,textarea,button:not([disabled])",$("#modal-body"));
    setTimeout(()=>{if(!backdrop.hidden)(first||$(".modal",backdrop))?.focus();},40);
  }
  function closeModal() {
    const backdrop=$("#modal-backdrop");if(backdrop.hidden)return;
    backdrop.hidden=true;document.body.style.overflow="";
    const target=modalReturnFocus;modalReturnFocus=null;
    if(target&&target.isConnected)setTimeout(()=>target.focus(),0);
  }
  function formValues(form) { return Object.fromEntries(new FormData(form).entries()); }

  function mealIcon(category) { return ({Breakfast:"☀",Lunch:"◒",Dinner:"☾",Snack:"✳"})[category]||"◉"; }
  function renderMealItems(items,showDelete=false) {
    if(!items.length) return emptyState("◉","No meals logged yet","Add your first meal to start your daily nutrition log.","Add a meal","add-meal");
    return "<div class='meal-list'>"+items.slice().sort((a,b)=>(a.time||"").localeCompare(b.time||"")).map(item=>{
      const micro=[item.fiber?"Fibre "+round(item.fiber)+" g":"",item.calcium?"Ca "+round(item.calcium)+" mg":"",item.iron?"Iron "+round(item.iron)+" mg":"",item.potassium?"K "+round(item.potassium)+" mg":"",item.vitaminC?"Vit C "+round(item.vitaminC)+" mg":"",item.vitaminB12?"B12 "+round(item.vitaminB12)+" µg":""].filter(Boolean).join(" · ");
      return "<div class='list-item'><div class='list-icon'>"+mealIcon(item.category)+"</div><div class='list-copy'><strong>"+safe(item.name)+"</strong><span>"+safe(item.category||"Meal")+" · "+prettyDate(item.date)+(item.time?" · "+safe(item.time):"")+"</span>"+(micro?"<small class='micro-line'>"+safe(micro)+"</small>":"")+"</div><div class='list-meta'>"+Math.round(num(item.calories))+" kcal<small>P "+round(item.protein)+"g · C "+round(item.carbs)+"g · F "+round(item.fat)+"g</small></div>"+
      (showDelete?"<button class='icon-button' data-action='delete-meal' data-id='"+safe(item.id)+"' aria-label='Delete meal'>×</button>":"")+"</div>";
    }).join("")+"</div>";
  }
    function lastSevenDays() {
    const days=[];
    for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push({date:d,key:dateKey(d),label:d.toLocaleDateString("en-IN",{weekday:"short"}).slice(0,2)});}
    return days;
  }
  function weeklyStats() {
    const days=lastSevenDays(),keys=days.map(item=>item.key);
    const workouts=state.workouts.filter(item=>keys.includes(item.date));
    const loggedDays=days.filter(day=>state.meals.some(item=>item.date===day.key));
    const totalsByDay=loggedDays.map(day=>nutritionTotals(state.meals.filter(item=>item.date===day.key)));
    const avg=totalsByDay.length?totalsByDay.reduce((total,item)=>({calories:total.calories+item.calories,protein:total.protein+item.protein}),{calories:0,protein:0}):{calories:0,protein:0};
    const water=days.reduce((sum,day)=>sum+num(state.waterByDate[day.key]),0);
    const proteinGoalDays=totalsByDay.filter(day=>day.protein>=num(state.targets.protein)&&num(state.targets.protein)>0).length;
    const workoutDays=new Set(workouts.map(item=>item.date)).size;
    return {days,workouts,workoutDays,loggedDays:loggedDays.length,proteinGoalDays,avgCalories:loggedDays.length?avg.calories/loggedDays.length:0,avgProtein:loggedDays.length?avg.protein/loggedDays.length:0,avgWater:water/7};
  }
  function renderActivityBars() {
    const days=lastSevenDays(),counts=days.map(d=>state.workouts.filter(x=>x.date===d.key).length),max=Math.max(1,...counts);
    return "<div class='activity-bars'>"+days.map((d,i)=>"<div class='activity-day'><div class='activity-bar-wrap'><div class='activity-bar "+(d.key===dateKey()?"today":"")+"' style='height:"+Math.max(4,counts[i]/max*100)+"%'></div></div><span>"+d.label+"</span><small>"+(counts[i]||"·")+"</small></div>").join("")+"</div>";
  }
  function renderWeeklySnapshot() {
    const w=weeklyStats();
    return "<section class='panel'><div class='panel-head'><div><h2>Your last 7 days</h2><div class='panel-sub'>A quick consistency snapshot, not a pass-or-fail score</div></div><span class='tag'>WEEKLY</span></div><div class='weekly-mini-grid'>"+
      "<div><strong>"+w.workouts.length+"</strong><span>workout sessions</span></div><div><strong>"+Math.round(w.avgProtein)+" g</strong><span>protein / logged day</span></div><div><strong>"+Math.round(w.avgCalories)+"</strong><span>calories / logged day</span></div><div><strong>"+(w.avgWater/1000).toFixed(1)+" L</strong><span>water / day</span></div></div></section>";
  }

  function renderVisualHero() {
    return "<section class='visual-hero'><div class='visual-hero-copy'><span class='eyebrow'>FITCHECK · YOUR DAILY RESET</span><h2>Build strength.<br>Keep your balance.</h2><p>Train with intention, eat with awareness and notice the progress you make every week.</p><span class='hero-stamp'>YOUR FITNESS, IN FOCUS <b>✦</b></span></div><div class='visual-hero-image'><img src='https://images.pexels.com/photos/31849596/pexels-photo-31849596.jpeg?cs=srgb&dl=pexels-foadshariyati-31849596.jpg&fm=jpg' alt='Athlete training with dumbbells inside a dark gym' loading='eager'></div></section>";
  }

  function renderCoachNotes() {
    const note = COACH_NOTES[coachNoteIndex];
    return "<section class='coach-note-card'><div class='coach-note-icon'>✦</div><div class='coach-note-copy'><span class='eyebrow'>COACH NOTE · " + String(coachNoteIndex+1).padStart(2,"0") + " / " + COACH_NOTES.length + "</span><h2 id='coach-note-title'>" + safe(note.title) + "</h2><p id='coach-note-text'>" + safe(note.text) + "</p><div class='coach-note-bottom'><span id='coach-note-count'>NOTE " + String(coachNoteIndex+1).padStart(2,"0") + "</span><span>Fresh thought every 5–6 seconds</span></div></div><div class='coach-note-orbit'>✧</div></section>";
  }

  function renderDailyCommandCenter() {
    const meals=todayMeals(),totals=nutritionTotals(meals),targets=state.targets;
    const water=num(state.waterByDate[dateKey()]);
    const workouts=todayWorkouts();
    const remainingCalories=Math.max(0,Math.round(num(targets.calories)-totals.calories));
    const remainingProtein=Math.max(0,round(num(targets.protein)-totals.protein));
    const remainingWater=Math.max(0,Math.round(num(targets.water)-water));
    const caloriePct=targets.calories?clamp(totals.calories/targets.calories*100):0;
    const proteinPct=targets.protein?clamp(totals.protein/targets.protein*100):0;
    const waterPct=targets.water?clamp(water/targets.water*100):0;
    const completed=[caloriePct>=100,proteinPct>=100,waterPct>=100,workouts.length>0].filter(Boolean).length;
    return "<section class='panel daily-command-panel'><div class='daily-command-heading'><div><span class='eyebrow'>YOUR DAILY COMMAND CENTER</span><h2>Today, at a glance</h2><p>"+completed+" of 4 daily goals reached. Small steps add up.</p></div><span class='daily-command-score'>"+Math.round(completed/4*100)+"%</span></div>"+
      "<div class='daily-command-grid'>"+
      "<div class='daily-goal-card'><div><span>Calories left</span><strong>"+remainingCalories.toLocaleString("en-IN")+" <small>kcal</small></strong></div><div class='command-track'><i style='width:"+caloriePct+"%'></i></div><small>"+Math.round(totals.calories)+" of "+num(targets.calories)+" kcal</small></div>"+
      "<div class='daily-goal-card'><div><span>Protein left</span><strong>"+remainingProtein+" <small>g</small></strong></div><div class='command-track protein'><i style='width:"+proteinPct+"%'></i></div><small>"+round(totals.protein)+" of "+num(targets.protein)+" g</small></div>"+
      "<div class='daily-goal-card'><div><span>Water left</span><strong>"+(remainingWater>=1000?(remainingWater/1000).toFixed(2)+" <small>L</small>":remainingWater+" <small>ml</small>")+"</strong></div><div class='command-track water'><i style='width:"+waterPct+"%'></i></div><small>"+(water/1000).toFixed(2)+" of "+(num(targets.water)/1000).toFixed(2)+" L</small></div>"+
      "<div class='daily-goal-card'><div><span>Workout</span><strong>"+(workouts.length?"Done":"Not yet")+"</strong></div><div class='command-track workout'><i style='width:"+(workouts.length?100:0)+"%'></i></div><small>"+(workouts.length?workouts.length+" session(s) logged":"A walk or recovery day counts too")+"</small></div></div>"+
      "<div class='daily-command-actions'><button class='btn btn-secondary btn-small' data-action='add-meal'>＋ Log food</button><button class='btn btn-secondary btn-small' data-action='add-water' data-ml='250'>＋ 250 ml water</button><button class='btn btn-primary btn-small' data-action='start-quick-workout'>Start workout ↗</button><button class='inline-link' data-page='ai'>Ask AI Coach →</button></div></section>";
  }

  function renderDashboard() {
    const meals=todayMeals(),workouts=todayWorkouts(),totals=nutritionTotals(meals),targets=state.targets;
    const water=num(state.waterByDate[dateKey()]);
    const lastWeight=state.weighIns.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
    const totalSets=workouts.reduce((s,w)=>s+(w.exercises||[]).reduce((a,e)=>a+num(e.sets),0),0);
    const pct=targets.calories?clamp(totals.calories/targets.calories*100):0;
    const circumference=314.16;
    return "<div class='page-heading'><div><span class='eyebrow'>OVERVIEW</span><h1>Today’s overview</h1><p>Your activity and nutrition at a glance.</p></div><div class='heading-actions'><button class='btn btn-secondary' data-action='add-meal'>＋ Log food</button><button class='btn btn-primary' data-action='add-workout'>＋ Log workout</button></div></div>"+
      "<div class='grid stats-grid'>"+statCard("Calories consumed",Math.round(totals.calories).toLocaleString("en-IN"),"kcal",Math.round(pct)+"% of daily target","◉")+statCard("Protein so far",round(totals.protein),"g","Target: "+targets.protein+" g","✳")+statCard("Training sessions",workouts.length,"today",totalSets+" working sets today","↗")+statCard("Latest weigh-in",lastWeight?round(lastWeight.weight):"—",lastWeight?state.profile.unit:"",lastWeight?"Recorded "+prettyDate(lastWeight.date):"Add your first check-in","⌁")+"</div>"+renderDailyCommandCenter()+
      "<div class='grid dashboard-grid'><div><section class='panel'><div class='panel-head'><div><h2>Nutrition at a glance</h2><div class='panel-sub'>Today's intake compared with your targets</div></div><button class='inline-link' data-page='nutrition'>View nutrition →</button></div><div class='macro-layout'><div class='calorie-ring'><svg viewBox='0 0 120 120' aria-hidden='true'><circle class='ring-track' cx='60' cy='60' r='50'></circle><circle class='ring-progress' cx='60' cy='60' r='50' stroke-dasharray='"+(circumference*pct/100)+" "+circumference+"'></circle></svg><div class='ring-center'><strong>"+Math.round(totals.calories).toLocaleString("en-IN")+"</strong><span>kcal eaten</span><small>"+Math.max(0,Math.round(targets.calories-totals.calories))+" kcal left</small></div></div><div class='macro-list'>"+macroRow("Protein",totals.protein,targets.protein,"","g")+macroRow("Carbs",totals.carbs,targets.carbs,"carbs","g")+macroRow("Fat",totals.fat,targets.fat,"fat","g")+"</div></div></section>"+
      "<section class='panel'><div class='panel-head'><div><h2>Today's meals</h2><div class='panel-sub'>"+meals.length+" entries added</div></div><button class='inline-link' data-action='add-meal'>＋ Add meal</button></div>"+renderMealItems(meals,true)+"</section>"+
      "<section class='panel'><div class='panel-head'><div><h2>Training rhythm</h2><div class='panel-sub'>Sessions across the last seven days</div></div><button class='inline-link' data-page='workouts'>Workout studio →</button></div>"+renderActivityBars()+"</section></div>"+
      "<div><section class='panel'><div class='panel-head'><div><h2>Hydration</h2><div class='panel-sub'>Small sips, steady progress</div></div><span class='tag blue'>DAILY</span></div><div class='water-card'><div class='water-visual'>♧</div><div class='water-copy'><strong>"+(water/1000).toFixed(2)+"<small style='font-size:12px;color:#96a58e'> L</small></strong><p>of "+(targets.water/1000).toFixed(1)+" L daily target</p><div class='progress-track'><div class='progress-fill water' style='width:"+(targets.water?clamp(water/targets.water*100):0)+"%'></div></div></div></div><div class='water-glass-count'>💧 " + Math.floor(water/250) + " × 250 ml glasses logged</div><div class='water-actions'><button data-action='add-water' data-ml='250'>＋ 250 ml</button><button data-action='add-water' data-ml='500'>＋ 500 ml</button><button data-action='remove-water' data-ml='250' " + (water<250?"disabled":"") + ">− 250 ml</button><button data-action='clear-water' " + (water===0?"disabled":"") + ">Reset</button></div></section>"+
      "<section class='panel'><div class='panel-head'><div><h2>Today's training</h2><div class='panel-sub'>"+workouts.length+" session(s) logged</div></div><button class='inline-link' data-action='add-workout'>＋ Add</button></div>"+renderWorkoutItems(workouts,false)+"</section>"+
      renderWeeklySnapshot()+"</div></div>";
  }

  function renderWorkoutItems(items,showActions=false,limit=10) {
    if(!items.length) return emptyState("↗","No workouts logged","Start from a saved routine or log a workout from scratch.","Log your first workout","add-workout");
    const sorted=items.slice().sort((a,b)=>(b.createdAt||b.date||"").localeCompare(a.createdAt||a.date||""));
    const visible=workoutHistoryShowAll?sorted:sorted.slice(0,limit);
    const cards=visible.map(item=>{
      const exercises=item.exercises||[],sets=exercises.reduce((sum,exercise)=>sum+normaliseSets(exercise).length,0);
      const breakdown=exercises.map(exercise=>{
        const details=normaliseSets(exercise);
        return "<div class='workout-exercise-detail'><strong>"+safe(exercise.name)+"</strong>"+(exercise.performanceNotRecorded?"<div><span>Exercise logged · set details not provided</span></div>":"<div>"+details.map((set,index)=>"<span>Set "+(index+1)+": "+safe(set.reps)+" reps × "+round(set.weight)+" kg"+(set.rpe?" · RPE "+round(set.rpe):"")+"</span>").join("")+"</div>")+"</div>";
      }).join("");
      const sessionVolume=workoutVolume(item);
      return "<article class='workout-history-card'><div class='list-item'><div class='list-icon'>↗</div><div class='list-copy'><strong>"+safe(item.name)+"</strong><span>"+safe(item.muscle||"Training")+" · "+exercises.length+" exercises · "+sets+" sets</span></div><div class='list-meta'>"+safe(item.duration||0)+" min<small>"+prettyDate(item.date)+"</small></div>"+
        (showActions?"<button class='icon-button' data-action='edit-workout' data-id='"+safe(item.id)+"' aria-label='Edit workout'>✎</button><button class='icon-button' data-action='delete-workout' data-id='"+safe(item.id)+"' aria-label='Delete workout'>×</button>":"")+"</div><div class='workout-volume-line'>"+Math.round(sessionVolume).toLocaleString("en-IN")+" kg logged volume</div><details class='workout-breakdown'><summary>View set-by-set log</summary><div class='workout-breakdown-list'>"+breakdown+"</div>"+(item.notes?"<p class='workout-saved-note'>"+safe(item.notes)+"</p>":"")+"</details></article>";
    }).join("");
    const historyControl=sorted.length>limit?"<div class='workout-history-more'><span>"+(workoutHistoryShowAll?"Showing all "+sorted.length+" sessions":"Showing the latest "+limit+" of "+sorted.length+" sessions")+"</span><button class='btn btn-ghost btn-small' data-action='toggle-workout-history'>"+(workoutHistoryShowAll?"Show recent only":"Show all history")+"</button></div>":"";
    return "<div class='workout-list'>"+cards+"</div>"+historyControl;
  }
  function normaliseSets(exercise) {
    if(!exercise||typeof exercise!=="object"||exercise.performanceNotRecorded)return [];
    if(Array.isArray(exercise.setDetails)&&exercise.setDetails.length) return exercise.setDetails.filter(set=>set&&typeof set==="object").map(set=>({reps:num(set.reps),weight:num(set.weight),rpe:num(set.rpe)}));
    const reps=String(exercise.reps||"12").split(/[\\/,]/).map(x=>num(x.trim())).filter(Boolean);
    const count=Math.max(1,Math.min(30,num(exercise.sets)||3));
    return Array.from({length:count},(_,i)=>({reps:reps[i]||reps[reps.length-1]||12,weight:num(exercise.load),rpe:0}));
  }
  function previousExercise(name,beforeDate) {
    const sessions=[];
    state.workouts.filter(w=>w.date<beforeDate).forEach(workout=>{
      const exercise=(workout.exercises||[]).find(item=>String(item.name||"").trim().toLowerCase()===String(name||"").trim().toLowerCase());
      if(!exercise)return;
      const sets=normaliseSets(exercise);
      if(!sets.length)return;
      const top=sets.slice().sort((a,b)=>b.weight-a.weight||b.reps-a.reps)[0];
      sessions.push({date:workout.date,weight:top.weight,reps:top.reps,volume:sets.reduce((sum,set)=>sum+set.reps*set.weight,0),sets:sets.length});
    });
    return sessions.sort((a,b)=>b.date.localeCompare(a.date))[0]||null;
  }
  function bestExerciseRecords() {
    const best={};
    state.workouts.forEach(workout=>(workout.exercises||[]).forEach(exercise=>normaliseSets(exercise).forEach(set=>{
      const key=String(exercise.name||"").toLowerCase();
      const estimatedOneRM=set.weight>0&&set.reps>0&&set.reps<=12?set.weight*(1+set.reps/30):0;
      if(!best[key]||set.weight>best[key].weight)best[key]={name:exercise.name,weight:set.weight,reps:set.reps,date:workout.date,estimatedOneRM};
    })));
    return Object.values(best).sort((a,b)=>b.weight-a.weight).slice(0,8);
  }
  function workoutVolume(workout) {
    return (workout.exercises||[]).reduce((total,exercise)=>total+normaliseSets(exercise).reduce((sum,set)=>sum+set.reps*set.weight,0),0);
  }
  function renderProgressiveOverload() {
    const sessionsByExercise={};
    state.workouts.forEach(workout=>(workout.exercises||[]).forEach(exercise=>{
      const sets=normaliseSets(exercise),key=String(exercise.name||"").trim().toLowerCase();
      if(!sets.length||!key)return;
      if(!sessionsByExercise[key])sessionsByExercise[key]=[];
      sessionsByExercise[key].push({name:exercise.name,date:workout.date,volume:sets.reduce((sum,set)=>sum+set.reps*set.weight,0),topSet:sets.slice().sort((a,b)=>b.weight-a.weight||b.reps-a.reps)[0],sets:sets.length});
    }));
    const comparisons=Object.values(sessionsByExercise).map(sessions=>{
      const ordered=sessions.sort((a,b)=>a.date.localeCompare(b.date));
      if(ordered.length<2)return null;
      const previous=ordered[ordered.length-2],latest=ordered[ordered.length-1];
      if(!previous.volume&&!latest.volume)return null;
      const change=previous.volume>0?((latest.volume-previous.volume)/previous.volume)*100:null;
      return {...latest,previous,change};
    }).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
    if(!comparisons.length)return "<div class='progression-empty'>Log the same exercise in two sessions with weights and reps to unlock your progression comparison.</div>";
    return "<div class='progression-list'>"+comparisons.map(item=>{
      const trend=item.change===null?"Baseline added":(item.change>=0?"+":"")+Math.round(item.change)+"%";
      const direction=item.change===null?"neutral":item.change>1?"up":item.change< -1?"down":"steady";
      return "<div class='progression-item'><div><strong>"+safe(item.name)+"</strong><span>"+prettyDate(item.previous.date)+" → "+prettyDate(item.date)+" · "+item.sets+" sets</span></div><div class='progression-metric'><strong class='"+direction+"'>"+trend+"</strong><small>"+Math.round(item.previous.volume).toLocaleString("en-IN")+" → "+Math.round(item.volume).toLocaleString("en-IN")+" kg</small></div></div>";
    }).join("")+"</div>";
  }
  function setRow(index,set={}) {
    return "<div class='set-entry'><span class='set-number'>"+(index+1)+"</span><label><span>Reps</span><input name='setReps' type='number' min='1' max='200' value='"+safe(set.reps||12)+"' required></label><label><span>Load kg</span><input name='setWeight' type='number' min='0' step='0.5' value='"+safe(set.weight||0)+"'></label><label><span>RPE</span><input name='setRpe' type='number' min='1' max='10' step='0.5' placeholder='—' value='"+safe(set.rpe||"")+"'></label><button type='button' class='icon-button set-remove' data-action='remove-set' aria-label='Remove set'>×</button></div>";
  }
  function exerciseRow(exercise={}) {
    const sets=normaliseSets(exercise.name?exercise:{sets:3,reps:"20 / 15 / 12",load:0});
    const prev=exercise.name?previousExercise(exercise.name,dateKey()):null;
    return "<div class='exercise-entry'><div class='exercise-entry-head'><label class='exercise-name-field'><span>Exercise name</span><input name='exerciseName' list='exercise-suggestions' required maxlength='70' placeholder='e.g. Bench press' value='"+safe(exercise.name||"")+"'></label><button type='button' class='icon-button exercise-remove' data-action='remove-exercise' aria-label='Remove exercise'>×</button></div>"+
      (prev?"<div class='previous-performance'>Last session · "+prettyDate(prev.date)+" · "+prev.weight+" kg × "+prev.reps+" reps · "+Math.round(prev.volume).toLocaleString("en-IN")+" kg total volume<br><small>Progression cue: repeat clean reps first; increase load only when your form and recovery are good.</small></div>":"")+
      "<div class='set-entry-heading'><span>SET</span><span>REPS</span><span>LOAD (KG)</span><span>RPE</span><span></span></div><div class='set-entry-list'>"+sets.map((set,index)=>setRow(index,set)).join("")+"</div>"+
      "<button type='button' class='inline-link add-set-link' data-action='add-set'>＋ Add set</button></div>";
  }
  function workoutForm(workout=null) {
    const exercises=workout?(workout.exercises||[]):[];
    const rows=exercises.length?exercises.map(exerciseRow).join(""):exerciseRow();
    const focuses=["Chest","Back","Shoulders","Biceps","Triceps","Legs","Core","Push","Pull","Upper","Lower","Arms","Full body","Cardio","Other"];
    const plannerSuggestions=Object.values(PLANNER_CATALOG).flat().map(item=>item[0]);
    const exerciseSuggestions=[...new Set(plannerSuggestions.concat(Object.values(EXERCISE_LIBRARY).flat(),state.workouts.flatMap(session=>(session.exercises||[]).map(item=>item.name))).filter(Boolean))].slice(0,250);
    return "<form id='workout-form' data-editing='"+safe(workout?workout.id:"")+"' data-plan-week='"+safe(workout&&workout.plannerWeekIndex!==undefined?workout.plannerWeekIndex:"")+"' data-plan-day='"+safe(workout&&workout.plannerDayId?workout.plannerDayId:"")+"'><div class='form-grid'><div class='form-field'><label for='workout-name'>Session name</label><input id='workout-name' name='name' required maxlength='60' placeholder='e.g. Chest day' value='"+safe(workout?workout.name:"")+"'></div>"+
      "<div class='form-field'><label for='workout-muscle'>Focus</label><select id='workout-muscle' name='muscle'>"+focuses.map(n=>"<option "+(workout&&workout.muscle===n?"selected":"")+">"+n+"</option>").join("")+"</select></div>"+
      "<div class='form-field'><label for='workout-duration'>Duration (minutes)</label><input id='workout-duration' name='duration' type='number' min='0' max='600' value='"+safe(workout?workout.duration:60)+"'></div>"+
      "<div class='form-field'><label for='workout-date'>Date</label><input id='workout-date' name='date' type='date' value='"+safe(workout?workout.date:dateKey())+"' required></div></div>"+
      "<div class='section-title'>Exercises and working sets</div><div class='exercise-builder' id='exercise-builder'>"+rows+"</div><datalist id='exercise-suggestions'>"+exerciseSuggestions.map(name=>"<option value='"+safe(name)+"'></option>").join("")+"</datalist><button type='button' class='btn btn-secondary btn-small' style='margin-top:12px' data-action='add-exercise'>＋ Add exercise</button>"+
      "<div class='form-field' style='margin-top:14px'><label for='workout-notes'>Session notes</label><textarea id='workout-notes' name='notes' rows='2' maxlength='500' placeholder='How did the session feel?'>"+safe(workout?workout.notes:"")+"</textarea></div>"+
      "<div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>"+(workout?"Update workout":"Save workout")+"</button></div></form>";
  }

  function getMonthDate(offset=0) { const d=new Date();return new Date(d.getFullYear(),d.getMonth()+offset,1); }
  function renderWorkoutCalendar() {
    const month=getMonthDate(calendarOffset),year=month.getFullYear(),m=month.getMonth(),first=new Date(year,m,1),daysInMonth=new Date(year,m+1,0).getDate();
    const offset=(first.getDay()+6)%7,labels=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    let cells=labels.map(x=>"<div class='calendar-weekday'>"+x+"</div>").join("");
    for(let i=0;i<offset;i++)cells+="<div class='calendar-cell muted-cell'></div>";
    for(let day=1;day<=daysInMonth;day++){
      const key=dateKey(new Date(year,m,day)),sessions=state.workouts.filter(w=>w.date===key),isToday=key===dateKey();
      cells+="<div class='calendar-cell "+(isToday?"calendar-today ":"")+(sessions.length?"has-training":"")+"' title='"+sessions.length+" workouts'><span>"+day+"</span>"+(sessions.length?"<i>"+sessions.length+"</i>":"")+"</div>";
    }
    return "<section class='panel'><div class='panel-head'><div><h2>Workout calendar</h2><div class='panel-sub'>Your training days at a glance</div></div><div class='calendar-controls'><button class='icon-button' data-action='calendar-prev' aria-label='Previous month'>‹</button><strong>"+month.toLocaleDateString("en-IN",{month:"long",year:"numeric"})+"</strong><button class='icon-button' data-action='calendar-next' aria-label='Next month'>›</button></div></div><div class='calendar-grid'>"+cells+"</div></section>";
  }
  function renderPersonalRecords(records=bestExerciseRecords()) {
    if(!records.length)return emptyState("★","No personal records yet","Your heaviest recorded set for each exercise will appear here.");
    return "<div class='pr-list'>"+records.slice(0,6).map(record=>"<div><span>"+safe(record.name)+"</span><strong>"+round(record.weight)+" kg</strong><small>"+record.reps+" reps · "+prettyDate(record.date)+(record.estimatedOneRM?" · est. 1RM "+round(record.estimatedOneRM)+" kg":"")+"</small></div>").join("")+"</div>";
  }
  function formatClock(seconds) {
    const mm=String(Math.floor(seconds/60)).padStart(2,"0"),ss=String(seconds%60).padStart(2,"0");
    return mm+":"+ss;
  }
  function renderRestTimer() {
    return "<section class='panel rest-timer-panel'><div class='panel-head'><div><h2>Rest timer</h2><div class='panel-sub'>A simple timer between working sets</div></div><span class='tag'>TRAINING TOOL</span></div><div class='rest-timer-layout'><div class='rest-timer-display' id='rest-timer-display'>"+formatClock(restRemaining)+"</div><div class='rest-timer-controls'><div class='rest-presets'><button data-action='rest-preset' data-seconds='60'>60s</button><button data-action='rest-preset' data-seconds='90'>90s</button><button data-action='rest-preset' data-seconds='120'>120s</button></div><div class='rest-main-actions'><button class='btn btn-primary' id='rest-start-button' data-action='rest-start'>Start</button><button class='btn btn-ghost btn-small' data-action='rest-reset'>Reset</button></div></div></div></section>";
  }
  function updateRestTimer() {
    const display=$("#rest-timer-display"),start=$("#rest-start-button");
    if(display)display.textContent=formatClock(restRemaining);
    if(start)start.textContent=restInterval?"Pause":"Start";
    const liveDisplay=$("#live-rest-timer"),liveStart=$("#live-rest-start-button");
    if(liveDisplay)liveDisplay.textContent=formatClock(restRemaining);
    if(liveStart)liveStart.textContent=restInterval?"Pause":"Start";
  }
  function stopRestTimer() {
    if(restInterval!==null){clearInterval(restInterval);restInterval=null;}
    restEndAt=0;updateRestTimer();
  }
  function startRestTimer() {
    if(restInterval!==null){restRemaining=Math.max(0,Math.ceil((restEndAt-Date.now())/1000));stopRestTimer();return;}
    if(restRemaining<=0)restRemaining=restPreset;
    restEndAt=Date.now()+restRemaining*1000;
    restInterval=setInterval(()=>{
      restRemaining=Math.max(0,Math.ceil((restEndAt-Date.now())/1000));updateRestTimer();
      if(restRemaining===0){
        stopRestTimer();
        if("Notification" in window&&Notification.permission==="granted")new Notification("FitCheck · Rest complete",{body:"Your next set is ready when you are.",icon:"./icon.svg"});
        else toast("Rest complete. Ready for your next set?");
      }
    },250);
    updateRestTimer();
  }


  const PLANNER_DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const PLANNER_EQUIPMENT=[["machine","Gym machines"],["dumbbell","Dumbbells"],["barbell","Barbells"],["cable","Cable station"],["smith","Smith machine"],["bench","Bench"],["bodyweight","Bodyweight"]];
  const PLANNER_CATALOG={
    Chest:[
      ["Barbell bench press","barbell","horizontal-press"],["Dumbbell flat press","dumbbell","horizontal-press"],["Machine chest press","machine","horizontal-press"],["Smith machine bench press","smith","horizontal-press"],["Incline dumbbell press","dumbbell","incline-press"],["Incline machine press","machine","incline-press"],["Pec deck fly","machine","fly"],["Cable chest fly","cable","fly"],["Push-ups","bodyweight","horizontal-press"],["Decline dumbbell press","dumbbell","decline-press"],["Low-to-high cable fly","cable","fly"],["Dumbbell floor press","dumbbell","horizontal-press"],
      ["Plate-loaded chest press","machine","horizontal-press"],["Converging chest press","machine","horizontal-press"],["Incline barbell bench press","barbell","incline-press"],["Smith machine incline press","smith","incline-press"],["Seated cable chest press","cable","horizontal-press"],["Single-arm cable chest press","cable","horizontal-press"],["High-to-low cable fly","cable","fly"],["Wide-grip push-up","bodyweight","horizontal-press"]
    ],
    Back:[
      ["Lat pulldown","machine","vertical-pull"],["Seated cable row","cable","horizontal-pull"],["Chest-supported dumbbell row","dumbbell","horizontal-pull"],["Barbell bent-over row","barbell","horizontal-pull"],["Assisted pull-up","machine","vertical-pull"],["One-arm dumbbell row","dumbbell","horizontal-pull"],["Straight-arm cable pulldown","cable","vertical-pull"],["T-bar row","machine","horizontal-pull"],["Back extension","bench","hinge"],["Inverted row","bodyweight","horizontal-pull"],["Close-grip lat pulldown","machine","vertical-pull"],["Dumbbell pullover","dumbbell","vertical-pull"],
      ["Chest-supported machine row","machine","horizontal-pull"],["Iso-lateral low row","machine","horizontal-pull"],["Machine high row","machine","horizontal-pull"],["Neutral-grip lat pulldown","machine","vertical-pull"],["Wide-grip lat pulldown","machine","vertical-pull"],["Single-arm cable row","cable","horizontal-pull"],["Cable high row","cable","horizontal-pull"],["Dumbbell shrug","dumbbell","scapular-elevation"]
    ],
    Shoulders:[
      ["Seated dumbbell shoulder press","dumbbell","vertical-press"],["Machine shoulder press","machine","vertical-press"],["Arnold press","dumbbell","vertical-press"],["Dumbbell lateral raise","dumbbell","lateral-raise"],["Cable lateral raise","cable","lateral-raise"],["Machine lateral raise","machine","lateral-raise"],["Reverse pec deck","machine","rear-delt"],["Rear-delt cable fly","cable","rear-delt"],["Face pull","cable","rear-delt"],["Dumbbell front raise","dumbbell","front-delt"],["Lean-away cable lateral raise","cable","lateral-raise"],["Seated lateral raise","dumbbell","lateral-raise"],
      ["Plate-loaded shoulder press","machine","vertical-press"],["Smith machine overhead press","smith","vertical-press"],["Standing dumbbell shoulder press","dumbbell","vertical-press"],["Bent-over dumbbell rear-delt raise","dumbbell","rear-delt"],["Seated reverse pec deck","machine","rear-delt"],["Single-arm cable front raise","cable","front-delt"],["Upright cable row","cable","upright-row"],["Dumbbell upright row","dumbbell","upright-row"]
    ],
    Biceps:[
      ["EZ-bar curl","barbell","curl"],["Alternating dumbbell curl","dumbbell","curl"],["Hammer curl","dumbbell","neutral-curl"],["Cable curl","cable","curl"],["Preacher curl machine","machine","curl"],["Incline dumbbell curl","dumbbell","curl"],["Concentration curl","dumbbell","curl"],["Reverse EZ-bar curl","barbell","reverse-curl"],["Bayesian cable curl","cable","curl"],["Cross-body hammer curl","dumbbell","neutral-curl"],
      ["Machine biceps curl","machine","curl"],["Spider curl","dumbbell","curl"],["Seated dumbbell curl","dumbbell","curl"],["Preacher EZ-bar curl","barbell","curl"],["Rope hammer curl","cable","neutral-curl"],["Zottman curl","dumbbell","reverse-curl"],["Single-arm cable curl","cable","curl"],["Wide-grip barbell curl","barbell","curl"]
    ],
    Triceps:[
      ["Rope triceps pushdown","cable","pushdown"],["Overhead cable extension","cable","overhead-extension"],["Skull crusher","barbell","extension"],["Close-grip bench press","barbell","compound-press"],["Assisted dip","machine","dip"],["Dumbbell overhead extension","dumbbell","overhead-extension"],["Dumbbell kickback","dumbbell","kickback"],["Diamond push-up","bodyweight","compound-press"],["Straight-bar pushdown","cable","pushdown"],["Lying dumbbell extension","dumbbell","extension"],
      ["V-bar pushdown","cable","pushdown"],["Single-arm cable pushdown","cable","pushdown"],["Reverse-grip cable pushdown","cable","pushdown"],["EZ-bar lying extension","barbell","extension"],["Machine triceps extension","machine","extension"],["Cable overhead rope extension","cable","overhead-extension"],["Single-arm dumbbell overhead extension","dumbbell","overhead-extension"],["Bench dip","bodyweight","dip"]
    ],
    Legs:[
      ["Leg press","machine","squat"],["Barbell back squat","barbell","squat"],["Goblet squat","dumbbell","squat"],["Smith machine squat","smith","squat"],["Leg extension","machine","knee-extension"],["Seated leg curl","machine","knee-flexion"],["Dumbbell Romanian deadlift","dumbbell","hinge"],["Barbell Romanian deadlift","barbell","hinge"],["Dumbbell split squat","dumbbell","single-leg"],["Reverse lunge","bodyweight","single-leg"],["Barbell hip thrust","barbell","hip-extension"],["Standing calf raise","machine","calf"],
      ["Hack squat","machine","squat"],["Pendulum squat","machine","squat"],["Lying leg curl","machine","knee-flexion"],["Standing leg curl","machine","knee-flexion"],["Bulgarian split squat","dumbbell","single-leg"],["Walking dumbbell lunge","dumbbell","single-leg"],["Hip abduction machine","machine","hip-abduction"],["Seated calf raise","machine","calf"]
    ],
    Core:[
      ["Plank","bodyweight","anti-extension"],["Dead bug","bodyweight","anti-extension"],["Cable crunch","cable","flexion"],["Reverse crunch","bodyweight","flexion"],["Hanging knee raise","machine","hip-flexion"],["Ab wheel rollout","bodyweight","anti-extension"],["Pallof press","cable","anti-rotation"],["Side plank","bodyweight","anti-rotation"],["Machine abdominal crunch","machine","flexion"],["Weighted sit-up","dumbbell","flexion"],
      ["Decline sit-up","bodyweight","flexion"],["Bicycle crunch","bodyweight","flexion"],["Hollow body hold","bodyweight","anti-extension"],["Weighted plank","dumbbell","anti-extension"],["Cable woodchop","cable","anti-rotation"],["Rotary torso machine","machine","anti-rotation"],["Captain's chair knee raise","machine","hip-flexion"],["V-up","bodyweight","flexion"]
    ]
  };

  const PLANNER_EXERCISE_IMAGES={
    "Barbell bench press":"bench-press-start.webp",
    "Dumbbell flat press":"db-bench-press-start.webp",
    "Machine chest press":"chest-press-machine-start.webp",
    "Smith machine bench press":"smith-machine-bench-press-start.webp",
    "Incline dumbbell press":"incline-db-press-start.webp",
    "Incline machine press":"smith-machine-incline-bench-press-start.webp",
    "Pec deck fly":"pec-deck-start.webp",
    "Cable chest fly":"cable-fly-start.webp",
    "Push-ups":"push-up-start.webp",
    "Decline dumbbell press":"decline-bench-press-start.webp",
    "Low-to-high cable fly":"cable-fly-start.webp",
    "Dumbbell floor press":"dumbbell-floor-press-start.webp",
    "Lat pulldown":"lat-pulldown-start.webp",
    "Seated cable row":"seated-cable-row-start.webp",
    "Chest-supported dumbbell row":"chest-supported-db-row-start.webp",
    "Barbell bent-over row":"barbell-row-start.webp",
    "Assisted pull-up":"assisted-pull-ups-start.webp",
    "One-arm dumbbell row":"single-arm-db-row-start.webp",
    "Straight-arm cable pulldown":"straight-arm-pulldown-start.webp",
    "T-bar row":"t-bar-row-start.webp",
    "Back extension":"back-extension-start.webp",
    "Inverted row":"inverted-row-start.webp",
    "Close-grip lat pulldown":"close-grip-lat-pulldown-start.webp",
    "Dumbbell pullover":"db-pullover-start.webp",
    "Seated dumbbell shoulder press":"seated-db-press-start.webp",
    "Machine shoulder press":"machine-shoulder-press-start.webp",
    "Arnold press":"arnold-press-start.webp",
    "Dumbbell lateral raise":"lateral-raise-start.webp",
    "Cable lateral raise":"cable-lateral-raise-start.webp",
    "Machine lateral raise":"plate-loaded-lateral-raise-start.webp",
    "Reverse pec deck":"machine-reverse-fly-start.webp",
    "Rear-delt cable fly":"cable-reverse-fly-start.webp",
    "Face pull":"face-pull-start.webp",
    "Dumbbell front raise":"dumbbell-front-raise-start.webp",
    "Lean-away cable lateral raise":"cable-lateral-raise-start.webp",
    "Seated lateral raise":"seated-dumbbell-lateral-raise-start.webp",
    "EZ-bar curl":"ez-bar-curl-start.webp",
    "Alternating dumbbell curl":"bicep-curl-start.webp",
    "Hammer curl":"hammer-curl-start.webp",
    "Cable curl":"cable-curl-start.webp",
    "Preacher curl machine":"machine-preacher-curl-start.webp",
    "Incline dumbbell curl":"incline-db-curl-start.webp",
    "Concentration curl":"concentration-curl-start.webp",
    "Reverse EZ-bar curl":"ez-bar-reverse-curl-start.webp",
    "Bayesian cable curl":"cable-curl-start.webp",
    "Cross-body hammer curl":"cross-body-hammer-curl-start.webp",
    "Rope triceps pushdown":"tricep-pushdown-start.webp",
    "Overhead cable extension":"cable-overhead-tricep-extension-start.webp",
    "Skull crusher":"skull-crusher-start.webp",
    "Close-grip bench press":"close-grip-bench-press-start.webp",
    "Assisted dip":"assisted-dips-start.webp",
    "Dumbbell overhead extension":"overhead-tricep-extension-start.webp",
    "Dumbbell kickback":"tricep-kickback-start.webp",
    "Diamond push-up":"diamond-push-ups-start.webp",
    "Straight-bar pushdown":"tricep-pushdown-start.webp",
    "Lying dumbbell extension":"lying-tricep-extension-start.webp",
    "Leg press":"leg-press-start.webp",
    "Barbell back squat":"squat-start.webp",
    "Goblet squat":"db-goblet-squat-start.webp",
    "Smith machine squat":"smith-machine-squat-start.webp",
    "Leg extension":"leg-extension-start.webp",
    "Seated leg curl":"seated-leg-curl-start.webp",
    "Dumbbell Romanian deadlift":"dumbbell-romanian-deadlift-start.webp",
    "Barbell Romanian deadlift":"romanian-deadlift-start.webp",
    "Dumbbell split squat":"dumbbell-split-squat-start.webp",
    "Reverse lunge":"reverse-lunge-start.webp",
    "Barbell hip thrust":"hip-thrust-start.webp",
    "Standing calf raise":"standing-calf-raise-start.webp",
    "Plank":"plank-main.webp",
    "Dead bug":"dead-bug-start.webp",
    "Cable crunch":"cable-crunch-start.webp",
    "Reverse crunch":"reverse-crunches-start.webp",
    "Hanging knee raise":"hanging-knee-raise-start.webp",
    "Ab wheel rollout":"ab-wheel-rollout-start.webp",
    "Pallof press":"cable-pallof-press-start.webp",
    "Side plank":"side-plank-main.webp",
    "Machine abdominal crunch":"machine-seated-crunch-start.webp",
    "Weighted sit-up":"sit-ups-start.webp"
  };

  function plannerMovementKind(exercise) {
    const pattern=String(exercise.pattern||"").toLowerCase();
    const name=String(exercise.name||"").toLowerCase();
    const muscle=String(exercise.muscle||"").toLowerCase();
    if(/press|dip/.test(pattern)||/press|push[- ]?up|dip/.test(name))return "press";
    if(/vertical-pull|horizontal-pull/.test(pattern)||/row|pulldown|pull[- ]?up/.test(name))return "pull";
    if(/fly|rear-delt|lateral-raise|front-delt|upright-row/.test(pattern)||/fly|lateral raise|front raise|face pull/.test(name))return "raise";
    if(/curl|pushdown|extension|kickback/.test(pattern)||/curl|pushdown|triceps extension|kickback/.test(name))return "arms";
    if(/squat|single-leg|knee-extension|knee-flexion|hinge|hip-extension|calf|hip-abduction/.test(pattern)||/squat|lunge|deadlift|leg press|leg curl|leg extension|calf raise|hip thrust/.test(name))return "legs";
    if(/flexion|anti-extension|anti-rotation|hip-flexion/.test(pattern)||/plank|crunch|sit-up|dead bug|ab wheel|knee raise|woodchop|pallof/.test(name))return "core";
    if(muscle==="chest")return "press";
    if(muscle==="back")return "pull";
    if(muscle==="shoulders")return "raise";
    if(muscle==="biceps"||muscle==="triceps")return "arms";
    if(muscle==="legs")return "legs";
    return "core";
  }

  function plannerExerciseGuideSvg(exercise,animated=false) {
    const kind=plannerMovementKind(exercise);
    const labels={press:"PUSH",pull:"PULL",raise:"RAISE",arms:"ARM CURL / EXTENSION",legs:"LOWER BODY",core:"CORE CONTROL"};
    const label=labels[kind]||"MOVEMENT GUIDE";
    const title=safe(exercise.name||"Exercise");
    const muscle=safe(exercise.muscle||"Strength training");
    let armValues="0 95 40;-48 95 40;0 95 40";
    let leftForearmValues="0 70 53;75 70 53;0 70 53";
    let rightForearmValues="0 120 53;-75 120 53;0 120 53";
    let legValues="0 95 63;8 95 63;0 95 63";
    let torsoValues="0 95 63;-8 95 63;0 95 63";
    if(kind==="pull")armValues="-112 95 40;0 95 40;-112 95 40";
    if(kind==="raise")armValues="0 95 40;-72 95 40;0 95 40";
    if(kind==="arms")armValues="0 95 40;-8 95 40;0 95 40";
    if(kind==="legs"){legValues="0 95 63;-13 95 63;0 95 63";torsoValues="0 95 63;7 95 63;0 95 63";}
    if(kind==="core"){torsoValues="0 95 63;-18 95 63;0 95 63";legValues="0 95 63;3 95 63;0 95 63";}
    if(animated) {
      const armsAnim=kind==="arms"?"":"<animateTransform attributeName='transform' type='rotate' values='"+armValues+"' dur='2.2s' repeatCount='indefinite'/>";
      const leftAnim=kind==="arms"?"<animateTransform attributeName='transform' type='rotate' values='"+leftForearmValues+"' dur='1.8s' repeatCount='indefinite'/>":"";
      const rightAnim=kind==="arms"?"<animateTransform attributeName='transform' type='rotate' values='"+rightForearmValues+"' dur='1.8s' repeatCount='indefinite'/>":"";
      const legsAnim="<animateTransform attributeName='transform' type='rotate' values='"+legValues+"' dur='2.4s' repeatCount='indefinite'/>";
      const torsoAnim="<animateTransform attributeName='transform' type='rotate' values='"+torsoValues+"' dur='2.4s' repeatCount='indefinite'/>";
      const cue="<g opacity='.85'><path d='M145 43 Q165 29 151 13' fill='none' stroke='var(--lime)' stroke-width='2' stroke-linecap='round' stroke-dasharray='4 4'><animate attributeName='stroke-dashoffset' values='0;-16' dur='1.2s' repeatCount='indefinite'/></path><path d='M146 13 L152 12 L153 19' fill='none' stroke='var(--lime)' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></g>";
      const pulse="<circle cx='95' cy='25' r='12' fill='none' stroke='var(--lime)' stroke-width='1' opacity='.3'><animate attributeName='r' values='10;13;10' dur='2.4s' repeatCount='indefinite'/><animate attributeName='opacity' values='.15;.55;.15' dur='2.4s' repeatCount='indefinite'/></circle>";
      return "<svg class='planner-motion-svg' viewBox='0 0 190 126' role='img' aria-label='"+title+" animated "+label.toLowerCase()+" movement' xmlns='http://www.w3.org/2000/svg'><title>"+title+" movement guide</title><rect width='190' height='126' rx='8' fill='var(--panel-2)'/><path d='M12 108 H178' stroke='var(--line)' stroke-width='1.5' stroke-linecap='round'/>"+pulse+"<g transform='translate(0 0)'><g>"+torsoAnim+"<circle cx='95' cy='24' r='8' fill='var(--panel-3)' stroke='var(--text)' stroke-width='2'/><path d='M95 33 L95 61 M84 42 L106 42 M86 61 L104 61' fill='none' stroke='var(--text)' stroke-width='5' stroke-linecap='round'/></g><g>"+armsAnim+"<path d='M84 40 L70 53 M106 40 L120 53' fill='none' stroke='var(--text)' stroke-width='4.5' stroke-linecap='round'/><g>"+leftAnim+"<path d='M70 53 L62 68' fill='none' stroke='var(--text)' stroke-width='4.5' stroke-linecap='round'/><circle cx='62' cy='68' r='4' fill='var(--lime)'/><path d='M56 68 H68' stroke='var(--lime)' stroke-width='3' stroke-linecap='round'/></g><g>"+rightAnim+"<path d='M120 53 L128 68' fill='none' stroke='var(--text)' stroke-width='4.5' stroke-linecap='round'/><circle cx='128' cy='68' r='4' fill='var(--lime)'/><path d='M122 68 H134' stroke='var(--lime)' stroke-width='3' stroke-linecap='round'/></g></g><g>"+legsAnim+"<path d='M86 61 L80 84 L77 104 M104 61 L110 84 L113 104' fill='none' stroke='var(--text)' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/><path d='M77 104 H88 M113 104 H124' stroke='var(--lime)' stroke-width='4' stroke-linecap='round'/></g></g>"+cue+"<text x='14' y='15' fill='var(--muted)' font-size='7' font-weight='700' letter-spacing='1.2'>MOTION GUIDE</text><text x='14' y='119' fill='var(--lime)' font-size='7' font-weight='800' letter-spacing='1.1'>"+label+"</text><text x='176' y='119' fill='var(--muted)' font-size='6' text-anchor='end'>"+muscle.toUpperCase()+"</text></svg>";
    }
    return "<svg class='planner-motion-svg' viewBox='0 0 190 126' role='img' aria-label='"+title+" "+label.toLowerCase()+" exercise illustration' xmlns='http://www.w3.org/2000/svg'><title>"+title+" exercise illustration</title><rect width='190' height='126' rx='8' fill='var(--panel-2)'/><path d='M12 108 H178' stroke='var(--line)' stroke-width='1.5' stroke-linecap='round'/><circle cx='95' cy='24' r='8' fill='var(--panel-3)' stroke='var(--text)' stroke-width='2'/><path d='M95 33 L95 61 M84 42 L70 53 L62 68 M106 42 L120 53 L128 68 M86 61 L80 84 L77 104 M104 61 L110 84 L113 104' fill='none' stroke='var(--text)' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/><circle cx='62' cy='68' r='4' fill='var(--lime)'/><circle cx='128' cy='68' r='4' fill='var(--lime)'/><path d='M56 68 H68 M122 68 H134 M77 104 H88 M113 104 H124' stroke='var(--lime)' stroke-width='4' stroke-linecap='round'/><path d='M145 43 Q165 29 151 13' fill='none' stroke='var(--lime)' stroke-width='2' stroke-linecap='round' stroke-dasharray='4 4'/><path d='M146 13 L152 12 L153 19' fill='none' stroke='var(--lime)' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><text x='14' y='15' fill='var(--muted)' font-size='7' font-weight='700' letter-spacing='1.2'>EXERCISE GUIDE</text><text x='14' y='119' fill='var(--lime)' font-size='7' font-weight='800' letter-spacing='1.1'>"+label+"</text><text x='176' y='119' fill='var(--muted)' font-size='6' text-anchor='end'>"+muscle.toUpperCase()+"</text></svg>";
  }

  function plannerExerciseImageMarkup(exercise) {
    const fallback="<div class='planner-fallback-art' hidden>"+plannerExerciseGuideSvg(exercise,false)+"</div>";
    const file=PLANNER_EXERCISE_IMAGES[exercise.name];
    if(!file) return "<div class='planner-exercise-visual planner-exercise-visual-fallback'>"+plannerExerciseGuideSvg(exercise,false)+"</div>";
    const url="https://raw.githubusercontent.com/RepDB/exercise-dataset/main/images/flat/"+file;
    return "<div class='planner-exercise-visual'><img src='"+url+"' alt='"+safe(exercise.name)+" exercise demonstration' loading='lazy' decoding='async' referrerpolicy='no-referrer' onerror='this.hidden=true;this.nextElementSibling.hidden=false'>"+fallback+"</div>";
  }

  function plannerExerciseAnimationMarkup(exercise) {
    const label=safe(exercise.name);
    return "<div class='planner-exercise-animation' aria-label='Animated movement guide for "+label+"'>"+plannerExerciseGuideSvg(exercise,true)+"</div>";
  }
  function plannerExerciseDemoType(exercise) {
    const name=String(exercise.name||"").toLowerCase();
    const pattern=String(exercise.pattern||"").toLowerCase();
    if(/push[- ]?up|diamond push/.test(name))return "pushup";
    if(/pullover/.test(name))return "pullover";
    if(/horizontal-press|incline-press|decline-press/.test(pattern)||/bench press|chest press|floor press/.test(name))return "bench";

    if(/upright-row/.test(pattern)||/upright row|shrug/.test(name))return "row";
    if(/pec deck|chest fly|cable fly|rear-delt/.test(pattern)||/fly/.test(name))return "fly";
    if(/lateral-raise|front-delt/.test(pattern)||/lateral raise|front raise/.test(name))return "raise";
    if(/face pull/.test(name))return "facepull";
    if(/assisted pull-up|pull-up|pullup/.test(name))return "pullup";
    if(/knee raise|captain.s chair/.test(name)||pattern==="hip-flexion")return "kneeraise";
    if(pattern==="vertical-pull"||/lat pulldown|straight-arm cable pulldown/.test(name))return "pulldown";
    if(pattern==="horizontal-pull"||/row|shrug/.test(name))return "row";
    if(pattern==="vertical-press"||/shoulder press|overhead press|arnold press/.test(name))return "overhead";
    if(pattern==="knee-extension")return "legextension";
    if(pattern==="knee-flexion")return "legcurl";
    if(/curl/.test(pattern)||/curl/.test(name))return "curl";
    if(/pushdown|extension|kickback|dip/.test(pattern)||/pushdown|skull crusher|triceps extension|kickback|bench dip|assisted dip/.test(name))return "triceps";
    if(pattern==="squat"||pattern==="single-leg"||/squat|lunge/.test(name))return "squat";
    if(pattern==="hinge"||/deadlift|back extension/.test(name))return "hinge";
    if(pattern==="hip-extension"||/hip thrust|glute bridge/.test(name))return "hipthrust";
    if(pattern==="calf")return "calf";
    if(pattern==="hip-abduction")return "abduction";
    if(/dead bug/.test(name))return "deadbug";
    if(/ab wheel|rollout/.test(name))return "rollout";
    if(/plank/.test(name)||pattern==="anti-extension")return "plank";
    if(pattern==="hip-flexion"||/knee raise|v-up/.test(name))return "kneeraise";
    if(/woodchop|rotary torso/.test(name)||pattern==="anti-rotation")return "rotation";
    if(pattern==="flexion"||/crunch|sit-up|bicycle|v-up/.test(name))return "crunch";
    return plannerMovementKind(exercise);
  }
  function plannerExerciseDemoCue(exercise) {
    const cues={
      bench:"Lower with control, then press back up.",
      pushup:"Keep head, hips and heels in one straight line.",
      fly:"Keep a soft elbow bend and bring hands together.",
      facepull:"Pull the rope toward eye level with elbows high.",
      pulldown:"Pull toward the upper chest and drive elbows down.",
      pullup:"Bring chest toward the bar and lower slowly.",
      row:"Pull toward the ribs without shrugging.",
      overhead:"Brace your core and press overhead.",
      raise:"Lift to shoulder height without swinging.",
      curl:"Keep elbows close and avoid body swing.",
      triceps:"Keep upper arms steady and extend at the elbows.",
      squat:"Sit hips down between knees and keep heels grounded.",
      hinge:"Push hips back and keep your spine neutral.",
      legextension:"Straighten the knee, pause, then lower slowly.",
      legcurl:"Curl heels toward hips with control.",
      hipthrust:"Drive hips up and squeeze glutes at the top.",
      calf:"Rise onto toes, pause, then lower slowly.",
      crunch:"Curl ribs toward pelvis without pulling your neck.",
      plank:"Brace abs and keep hips level.",
      deadbug:"Move opposite arm and leg while keeping back steady.",
      rollout:"Reach forward while bracing, then return slowly.",
      kneeraise:"Lift knees without swinging your body.",
      rotation:"Rotate through your upper trunk with control.",
      pullover:"Move arms overhead within a comfortable range.",
      abduction:"Move knees outward while keeping pelvis steady."
    };
    return cues[plannerExerciseDemoType(exercise)]||"Use a controlled range and keep the working muscle engaged.";
  }
  function plannerExerciseDemoMarkup(exercise) {
    const type=plannerExerciseDemoType(exercise);
    const title=safe(exercise.name||"Exercise");
    const scenes={
      bench:"<path class='demo-equipment' d='M12 48 H79 M22 48 L18 60 M70 48 L76 60'/><circle class='demo-skin' cx='20' cy='38' r='5'/><path class='demo-body' d='M26 39 H58 L73 43 M57 39 L66 34'/><path class='demo-limb' d='M32 35 L37 23 L43 20 M47 35 L50 23 L55 20 M73 43 L84 48'/><g class='demo-bar'><path class='demo-equipment' d='M26 17 H68 M29 12 V22 M65 12 V22'/><circle class='demo-equipment-fill' cx='25' cy='17' r='4'/><circle class='demo-equipment-fill' cx='69' cy='17' r='4'/></g>",
      pushup:"<g class='demo-moving-body'><circle class='demo-skin' cx='13' cy='28' r='5'/><path class='demo-body' d='M19 30 L55 37 L82 43'/><path class='demo-limb' d='M28 32 L31 47 L37 53 M52 37 L58 50 L65 54 M80 43 L89 52'/><path class='demo-equipment' d='M28 54 H40 M59 55 H70'/></g>",
      fly:"<path class='demo-equipment' d='M12 48 H79 M22 48 L18 60 M70 48 L76 60'/><circle class='demo-skin' cx='20' cy='38' r='5'/><path class='demo-body' d='M26 39 H58 L73 43'/><g class='demo-fly-arms'><path class='demo-limb' d='M39 35 L29 24 L18 25 M49 35 L59 24 L70 25'/><circle class='demo-equipment-fill' cx='18' cy='25' r='3'/><circle class='demo-equipment-fill' cx='70' cy='25' r='3'/></g>",
      facepull:"<circle class='demo-skin' cx='43' cy='15' r='5'/><path class='demo-body' d='M43 21 L43 43 L34 57 M43 43 L53 57'/><path class='demo-limb' d='M40 26 L31 33 L43 30 M46 26 L55 33 L43 30'/><path class='demo-equipment' d='M88 18 V48 M86 18 H93'/><path class='demo-cable' d='M88 25 L55 31'/><g class='demo-handle'><circle class='demo-equipment-fill' cx='55' cy='31' r='3'/></g>",
      pulldown:"<path class='demo-equipment' d='M20 12 H78 M24 12 V17 M74 12 V17 M31 48 H67'/><circle class='demo-skin' cx='49' cy='22' r='5'/><path class='demo-body' d='M49 28 V44 M49 44 L39 51 M49 44 L59 51'/><path class='demo-limb' d='M43 30 L38 22 L38 16 M55 30 L60 22 L60 16'/><g class='demo-bar'><path class='demo-equipment' d='M30 16 H68'/><circle class='demo-equipment-fill' cx='30' cy='16' r='3'/><circle class='demo-equipment-fill' cx='68' cy='16' r='3'/></g><path class='demo-equipment' d='M33 51 H65'/>",
      pullup:"<path class='demo-equipment' d='M19 10 H81 M24 10 V16 M76 10 V16'/><circle class='demo-skin' cx='50' cy='23' r='5'/><path class='demo-body' d='M50 29 V45 M50 45 L41 58 M50 45 L59 58'/><g class='demo-hanging-arms'><path class='demo-limb' d='M44 31 L35 21 L35 12 M56 31 L65 21 L65 12'/></g><path class='demo-equipment' d='M31 12 H69'/>",
      row:"<path class='demo-equipment' d='M14 52 H50 M25 52 V59 M48 52 V59'/><circle class='demo-skin' cx='40' cy='16' r='5'/><g class='demo-hinge-body'><path class='demo-body' d='M40 22 L47 39 L69 43'/><path class='demo-limb' d='M44 30 L32 40 L24 42 M47 31 L58 39 L67 40'/><path class='demo-limb' d='M47 39 L40 52 L34 58 M47 39 L57 52 L64 58'/></g><path class='demo-cable' d='M89 40 H68'/><g class='demo-handle'><circle class='demo-equipment-fill' cx='68' cy='40' r='3'/></g>",
      overhead:"<circle class='demo-skin' cx='50' cy='12' r='5'/><path class='demo-body' d='M50 18 V42 M50 42 L40 59 M50 42 L60 59'/><g class='demo-overhead-arms'><path class='demo-limb' d='M46 23 L37 13 L35 5 M54 23 L63 13 L65 5'/><circle class='demo-equipment-fill' cx='35' cy='5' r='3'/><circle class='demo-equipment-fill' cx='65' cy='5' r='3'/></g>",
      raise:"<circle class='demo-skin' cx='50' cy='12' r='5'/><path class='demo-body' d='M50 18 V42 M50 42 L40 59 M50 42 L60 59'/><g class='demo-raise-arms'><path class='demo-limb' d='M46 23 L39 34 L35 42 M54 23 L61 34 L65 42'/><circle class='demo-equipment-fill' cx='35' cy='42' r='3'/><circle class='demo-equipment-fill' cx='65' cy='42' r='3'/></g>",
      curl:"<circle class='demo-skin' cx='50' cy='12' r='5'/><path class='demo-body' d='M50 18 V42 M50 42 L40 59 M50 42 L60 59'/><path class='demo-limb' d='M46 23 L38 34 M54 23 L62 34'/><g class='demo-curl-arms'><path class='demo-limb' d='M38 34 L39 48 M62 34 L61 48'/><circle class='demo-equipment-fill' cx='39' cy='48' r='3'/><circle class='demo-equipment-fill' cx='61' cy='48' r='3'/></g>",
      triceps:"<circle class='demo-skin' cx='50' cy='12' r='5'/><path class='demo-body' d='M50 18 V42 M50 42 L40 59 M50 42 L60 59'/><path class='demo-limb' d='M46 23 L37 30 M54 23 L63 30'/><g class='demo-triceps-arms'><path class='demo-limb' d='M37 30 L39 45 M63 30 L61 45'/><circle class='demo-equipment-fill' cx='39' cy='45' r='3'/><circle class='demo-equipment-fill' cx='61' cy='45' r='3'/></g>",
      squat:"<circle class='demo-skin' cx='50' cy='10' r='5'/><g class='demo-squat-body'><path class='demo-body' d='M50 16 V34'/><path class='demo-limb' d='M46 22 L37 31 L32 37 M54 22 L63 31 L68 37 M50 34 L39 44 L34 58 M50 34 L61 44 L66 58'/><path class='demo-equipment' d='M25 17 H75 M29 13 V21 M71 13 V21'/></g>",
      hinge:"<circle class='demo-skin' cx='50' cy='10' r='5'/><g class='demo-hinge-body'><path class='demo-body' d='M50 16 L59 38'/><path class='demo-limb' d='M53 22 L42 30 L34 35 M57 24 L69 31 L75 34 M59 38 L43 47 L39 59 M59 38 L70 48 L73 59'/><path class='demo-equipment' d='M27 39 H76 M31 35 V43 M72 35 V43'/></g>",
      legextension:"<path class='demo-equipment' d='M20 42 H65 M28 42 V57 M60 42 V57 M63 35 V49'/><circle class='demo-skin' cx='37' cy='12' r='5'/><path class='demo-body' d='M37 18 L42 35 L54 40'/><path class='demo-limb' d='M38 22 L28 31 L27 39 M42 35 L53 43'/><g class='demo-lower-leg'><path class='demo-limb' d='M53 43 L72 50 L85 50'/><circle class='demo-equipment-fill' cx='73' cy='50' r='3'/></g>",
      legcurl:"<path class='demo-equipment' d='M15 39 H78 M21 39 V54 M70 39 V54'/><circle class='demo-skin' cx='23' cy='27' r='5'/><path class='demo-body' d='M29 29 L55 36'/><path class='demo-limb' d='M30 31 L33 41 L37 51 M54 36 L69 41'/><g class='demo-curl-leg'><path class='demo-limb' d='M69 41 L84 35 L91 37'/></g>",
      hipthrust:"<path class='demo-equipment' d='M12 47 H43 M18 47 V59 M40 47 V59'/><circle class='demo-skin' cx='16' cy='40' r='5'/><g class='demo-hip-body'><path class='demo-body' d='M22 41 L45 38 L61 44'/><path class='demo-limb' d='M58 44 L73 48 L80 58 M48 39 L58 28'/></g><path class='demo-equipment' d='M42 36 H62'/><circle class='demo-equipment-fill' cx='42' cy='36' r='3'/><circle class='demo-equipment-fill' cx='62' cy='36' r='3'/>",
      calf:"<circle class='demo-skin' cx='50' cy='11' r='5'/><g class='demo-calf-body'><path class='demo-body' d='M50 17 V40'/><path class='demo-limb' d='M46 23 L38 34 L38 39 M54 23 L62 34 L62 39 M50 40 L43 55 L39 59 M50 40 L57 55 L61 59'/><path class='demo-equipment' d='M32 60 H68'/></g>",
      crunch:"<path class='demo-equipment' d='M14 53 H85'/><circle class='demo-skin' cx='23' cy='45' r='5'/><g class='demo-crunch-body'><path class='demo-body' d='M29 46 L49 47 L66 48'/><path class='demo-limb' d='M65 48 L78 54 L82 59 M50 47 L57 56 L62 59 M31 46 L36 38 L43 37'/></g>",
      plank:"<path class='demo-equipment' d='M8 57 H92'/><g class='demo-plank-body'><circle class='demo-skin' cx='13' cy='30' r='5'/><path class='demo-body' d='M19 32 L54 39 L81 44'/><path class='demo-limb' d='M27 34 L29 50 L36 56 M54 39 L59 51 L65 56 M80 44 L89 55'/></g>",
      deadbug:"<path class='demo-equipment' d='M10 52 H90'/><circle class='demo-skin' cx='18' cy='43' r='5'/><path class='demo-body' d='M24 44 H55'/><g class='demo-deadbug-arms'><path class='demo-limb' d='M30 42 L27 25 L22 20 M39 42 L42 26 L48 21'/></g><g class='demo-deadbug-legs'><path class='demo-limb' d='M54 44 L70 29 L78 25 M54 44 L68 51 L80 50'/></g>",
      rollout:"<path class='demo-equipment' d='M12 56 H88'/><circle class='demo-skin' cx='22' cy='30' r='5'/><g class='demo-roll-body'><path class='demo-body' d='M28 32 L53 39 L73 43'/><path class='demo-limb' d='M34 34 L29 48 L25 55 M53 39 L59 49 L63 55 M72 43 L82 48'/><circle class='demo-equipment-fill' cx='84' cy='51' r='5'/></g>",
      kneeraise:"<path class='demo-equipment' d='M20 8 H80 M25 8 V15 M75 8 V15'/><circle class='demo-skin' cx='50' cy='20' r='5'/><path class='demo-body' d='M50 26 V42'/><path class='demo-hanging-arms demo-limb' d='M46 28 L35 17 L35 9 M54 28 L65 17 L65 9'/><g class='demo-raise-knees'><path class='demo-limb' d='M50 42 L42 52 L34 46 M50 42 L58 52 L66 46'/></g>",
      rotation:"<circle class='demo-skin' cx='50' cy='11' r='5'/><g class='demo-rotation-body'><path class='demo-body' d='M50 17 V42'/><path class='demo-limb' d='M46 23 L33 31 L29 39 M54 23 L67 31 L71 39 M50 42 L42 58 M50 42 L58 58'/><path class='demo-equipment' d='M25 38 H75'/></g>",
      pullover:"<path class='demo-equipment' d='M12 48 H82 M20 48 V59 M76 48 V59'/><circle class='demo-skin' cx='19' cy='39' r='5'/><path class='demo-body' d='M25 40 H57 L74 44'/><g class='demo-pullover-arms'><path class='demo-limb' d='M42 35 L50 22 L60 18 M50 35 L59 22 L67 18'/></g><circle class='demo-equipment-fill' cx='65' cy='16' r='4'/>",
      abduction:"<circle class='demo-skin' cx='50' cy='11' r='5'/><path class='demo-body' d='M50 17 V39'/><path class='demo-limb' d='M46 23 L38 32 L37 39 M54 23 L62 32 L63 39'/><g class='demo-abduction-legs'><path class='demo-limb' d='M50 39 L43 50 L42 60 M50 39 L57 50 L58 60'/></g>"
    };
    const cue=safe(plannerExerciseDemoCue(exercise));
    return "<span class='planner-exercise-demo demo-"+type+"' role='img' aria-label='Animated form guide for "+title+". "+cue+"' title='"+title+": "+cue+"'><svg viewBox='0 0 100 68' focusable='false' aria-hidden='true' xmlns='http://www.w3.org/2000/svg'><path class='demo-floor' d='M5 62 H95'/>"+(scenes[type]||scenes.curl)+"</svg></span>";
  }
  function plannerExerciseVisualPairMarkup(exercise) {
    return plannerExerciseDemoMarkup(exercise);
  }
  let plannerWeekIndex=0;
  function plannerWeekStart(date=new Date()) {const d=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);d.setDate(d.getDate()-((d.getDay()+6)%7));return dateKey(d);}
  function plannerAddDays(key,count) {const d=dateFromKey(key);d.setDate(d.getDate()+count);return dateKey(d);}
  function plannerConfigFromForm(form) {
    const values=formValues(form),trainingDays=$$("input[name=trainingDays]:checked",form).map(x=>x.value),equipment=$$("input[name=plannerEquipment]:checked",form).map(x=>x.value),dayMuscles={};if(!equipment.length)equipment.push("bodyweight");
    PLANNER_DAYS.forEach(day=>{dayMuscles[day]=values["muscle-"+day]||"Rest";});
    return {experience:values.experience||"beginner",goal:values.goal||state.profile.goal||"Body recomposition",sessionMinutes:clamp(num(values.sessionMinutes)||60,25,150),splitStyle:values.splitStyle==="automatic"?"automatic":"custom",trainingDays,dayMuscles,equipment};
  }
  function plannerPreferencesMarkup(config) {
    const c=config||state.workoutPlanner.config,selectedDays=Array.isArray(c.trainingDays)?c.trainingDays:[],selectedGear=Array.isArray(c.equipment)?c.equipment:[];
    const goals=["Body recomposition","Build muscle","Improve strength","General fitness","Improve endurance","Maintain routine"],muscles=["Rest","Back","Chest","Legs","Shoulders","Biceps","Triceps","Core","Arms","Full body"];
    return "<details class='planner-settings'><summary><span><b>Plan preferences & gym equipment</b><small>Tell FitCheck which days and equipment you can use.</small></span><span class='planner-settings-caret'>⌄</span></summary><form id='workout-plan-config'>"+
      "<div class='planner-config-grid'><label class='form-field'><span>Experience</span><select name='experience'><option value='beginner' "+(c.experience==="beginner"?"selected":"")+">Beginner</option><option value='intermediate' "+(c.experience==="intermediate"?"selected":"")+">Intermediate</option><option value='advanced' "+(c.experience==="advanced"?"selected":"")+">Advanced</option></select></label>"+
      "<label class='form-field'><span>Main goal</span><select name='goal'>"+goals.map(g=>"<option value='"+safe(g)+"' "+(c.goal===g?"selected":"")+">"+safe(g)+"</option>").join("")+"</select></label>"+
      "<label class='form-field'><span>Session duration</span><select name='sessionMinutes'>"+[30,45,60,75,90,120].map(m=>"<option value='"+m+"' "+(num(c.sessionMinutes)===m?"selected":"")+">"+m+" minutes</option>").join("")+"</select></label>"+
      "<label class='form-field'><span>Split selection</span><select name='splitStyle'><option value='custom' "+(c.splitStyle!=="automatic"?"selected":"")+">Use my custom muscle days</option><option value='automatic' "+(c.splitStyle==="automatic"?"selected":"")+">Choose split automatically</option></select></label></div>"+
      "<div class='planner-config-section'><div class='planner-config-title'><strong>Training days</strong><small>Select your available days. Unchecked days stay as rest days.</small></div><div class='planner-day-checks'>"+PLANNER_DAYS.map(d=>"<label class='planner-day-check'><input type='checkbox' name='trainingDays' value='"+d+"' "+(selectedDays.includes(d)?"checked":"")+"><span>"+d.slice(0,3)+"</span></label>").join("")+"</div></div>"+
      "<div class='planner-config-section'><div class='planner-config-title'><strong>Custom weekly muscle split</strong><small>Used when “custom muscle days” is selected.</small></div><div class='planner-muscle-map'>"+PLANNER_DAYS.map(d=>"<label><span>"+d+"</span><select name='muscle-"+d+"'>"+muscles.map(m=>"<option value='"+m+"' "+((c.dayMuscles||{})[d]===m?"selected":"")+">"+m+"</option>").join("")+"</select></label>").join("")+"</div></div>"+
      "<div class='planner-config-section'><div class='planner-config-title'><strong>Equipment available at my gym</strong><small>Exercises that need unselected equipment will not be generated.</small></div><div class='planner-equipment-grid'>"+PLANNER_EQUIPMENT.map(e=>"<label><input type='checkbox' name='plannerEquipment' value='"+e[0]+"' "+(selectedGear.includes(e[0])?"checked":"")+"><span>"+e[1]+"</span></label>").join("")+"</div></div>"+
      "<div class='planner-preference-actions'><span class='small-note'>Your logged workouts stay untouched when preferences change.</span><button type='button' class='btn btn-secondary btn-small' data-action='save-workout-planner-settings'>Save preferences</button></div></form></details>";
  }
  function plannerScheduledDays(config) {
    const days=(config.trainingDays||[]).filter(d=>PLANNER_DAYS.includes(d)).sort((a,b)=>PLANNER_DAYS.indexOf(a)-PLANNER_DAYS.indexOf(b));
    if(!days.length)return [];
    if(config.splitStyle!=="automatic")return days.map(d=>({day:d,focus:(config.dayMuscles||{})[d]||"Rest"})).filter(x=>x.focus!=="Rest");
    const n=days.length,pattern=n<=3?Array.from({length:n},()=>"Full body"):n===4?["Upper","Lower","Upper","Lower"]:n===5?["Push","Pull","Legs","Upper","Lower"]:["Push","Pull","Legs","Push","Pull","Legs"];
    return days.map((d,i)=>({day:d,focus:pattern[i%pattern.length]}));
  }
  function plannerMuscleDistribution(focus) {
    const map={Chest:[["Chest",4]],Back:[["Back",4]],Legs:[["Legs",5]],Shoulders:[["Shoulders",4]],Biceps:[["Biceps",4]],Triceps:[["Triceps",4]],Core:[["Core",4]],Arms:[["Biceps",2],["Triceps",2]],Push:[["Chest",2],["Shoulders",1],["Triceps",1]],Pull:[["Back",2],["Biceps",2]],Upper:[["Chest",1],["Back",1],["Shoulders",1],["Biceps",1],["Triceps",1]],Lower:[["Legs",3],["Core",1]],"Full body":[["Chest",1],["Back",1],["Legs",1],["Shoulders",1]]};
    return map[focus]||[[focus,4]];
  }
  function plannerCatalogFor(muscle,equipment) {return (PLANNER_CATALOG[muscle]||[]).map(x=>({name:x[0],equipment:x[1],pattern:x[2],muscle:muscle})).filter(x=>(equipment||[]).includes(x.equipment)||x.equipment==="bodyweight");}
  function configSetCount(experience) {return experience==="advanced"?4:3;}
  function plannerChooseExercises(focus,weekIndex,dayIndex,equipment,deload) {
    const selected=[];
    plannerMuscleDistribution(focus).forEach((part,pi)=>{
      const muscle=part[0],count=part[1];let options=plannerCatalogFor(muscle,equipment);if(!options.length)options=plannerCatalogFor(muscle,["bodyweight"]);if(!options.length)return;
      const start=(weekIndex*3+dayIndex*2+pi*5)%options.length;
      for(let i=0;i<Math.min(count,options.length);i++){const pick=options[(start+i*2+options.length)%options.length];if(selected.some(x=>x.name===pick.name))continue;
        selected.push({...pick,id:makeId(),sets:deload?2:configSetCount(state.workoutPlanner.config.experience),repRange:["Chest","Back","Legs","Shoulders"].includes(muscle)?"8–12":"10–15",isManualReplacement:false});}
    });return selected;
  }
  function plannerWeekPhase(index) {
    if(index===3)return {title:"Recovery & technique week",note:"A lighter week with fewer working sets. Keep reps controlled and finish sets with comfortable reserve."};
    if(index===7)return {title:"Review & next-cycle week",note:"Review strength, consistency and exercise comfort. Keep effort controlled before building the next cycle."};
    if(index<3)return {title:"Foundation block",note:"Learn the movements, establish working loads and build consistent technique."};
    return {title:"Progressive build block",note:"Use the planned variations and progress reps or load only when technique stays consistent."};
  }
  function generateWorkoutPlanFromConfig(config) {
    const scheduled=plannerScheduledDays(config);if(!scheduled.length)throw new Error("Choose at least one training day and assign a muscle group.");
    const start=plannerWeekStart(),weeks=Array.from({length:8},(_,wi)=>{
      const phase=plannerWeekPhase(wi),deload=wi===3||wi===7;
      const days=scheduled.map((schedule,di)=>({id:makeId(),day:schedule.day,date:plannerAddDays(start,wi*7+PLANNER_DAYS.indexOf(schedule.day)),focus:schedule.focus,title:schedule.focus+" day",status:"planned",completedWorkoutId:"",exercises:plannerChooseExercises(schedule.focus,wi,di,config.equipment,deload)}));
      return {number:wi+1,startDate:plannerAddDays(start,wi*7),phase:phase.title,note:phase.note,days};
    });return {id:makeId(),createdAt:new Date().toISOString(),startDate:start,config:clone(config),weeks};
  }
  function plannerEquipmentLabel(key) {const item=PLANNER_EQUIPMENT.find(x=>x[0]===key);return item?item[1]:key;}
  function plannerWeekCompletion(week) {const days=week.days||[],completed=days.filter(x=>x.status==="completed").length;return {completed,total:days.length,pct:days.length?Math.round(completed/days.length*100):0};}
  function renderPlannerWeek(week,index) {
    if(!week)return "";const completion=plannerWeekCompletion(week),phase=plannerWeekPhase(index);
    const cards=week.days.map(day=>{
      const exercises=day.exercises.map(exercise=>{
        const previous=previousExercise(exercise.name,day.date);
        return "<div class='planner-exercise-row'><div class='planner-exercise-main'><div class='planner-exercise-heading'><strong>"+safe(exercise.name)+"</strong>"+plannerExerciseVisualPairMarkup(exercise)+"</div><small class='planner-exercise-cue'>"+safe(plannerExerciseDemoCue(exercise))+"</small><span>"+safe(plannerEquipmentLabel(exercise.equipment))+" · "+exercise.sets+" sets · "+safe(exercise.repRange)+" reps"+(exercise.isManualReplacement?" · <b>replaced</b>":"")+"</span>"+(previous?"<small>Last recorded: "+round(previous.weight)+" kg × "+previous.reps+" reps. Aim for clean reps before adding load.</small>":"")+"</div><button class='btn btn-ghost btn-small' data-action='replace-planner-exercise' data-week-index='"+index+"' data-day-id='"+safe(day.id)+"' data-exercise-id='"+safe(exercise.id)+"'>Replace</button></div>";
      }).join("");
      const status=day.status==="completed"?"Completed":day.status==="skipped"?"Skipped":"Planned";
      return "<article class='planner-day-card'><div class='planner-day-head'><div><span class='planner-day-date'>"+safe(day.day)+" · "+prettyDate(day.date,{day:"numeric",month:"short"})+"</span><h3>"+safe(day.title)+"</h3><small>"+day.exercises.length+" exercises · "+safe(state.workoutPlanner.config.sessionMinutes)+" min target</small></div><span class='planner-status "+safe(day.status)+"'>"+status+"</span></div><div class='planner-exercise-list'>"+(exercises||"<p class='small-note'>No exercises match the current equipment profile. Update gym equipment preferences.</p>")+"</div><div class='planner-day-actions'><button class='btn btn-primary btn-small' data-action='start-planned-workout' data-week-index='"+index+"' data-day-id='"+safe(day.id)+"'>"+(day.status==="completed"?"Train again":"Start this workout")+"</button>"+(day.status!=="completed"?"<button class='btn btn-ghost btn-small' data-action='skip-planned-workout' data-week-index='"+index+"' data-day-id='"+safe(day.id)+"'>Mark skipped</button>":"")+"</div></article>";
    }).join("");
    return "<div class='planner-week-summary'><div><span class='eyebrow'>WEEK "+week.number+" · "+safe(phase.title.toUpperCase())+"</span><h3>"+prettyDate(week.startDate,{day:"numeric",month:"short"})+" – "+prettyDate(plannerAddDays(week.startDate,6),{day:"numeric",month:"short",year:"numeric"})+"</h3><p>"+safe(phase.note)+"</p></div><div class='planner-week-progress'><strong>"+completion.completed+"/"+completion.total+"</strong><small>sessions done</small><div><i style='width:"+completion.pct+"%'></i></div></div></div><div class='planner-day-grid'>"+cards+"</div>";
  }
  function renderPlannerSmartReview() {
    const plan=state.workoutPlanner.activePlan;if(!plan||!Array.isArray(plan.weeks))return "";
    const today=dateKey(),allDays=plan.weeks.flatMap(week=>week.days||[]);
    const missed=allDays.filter(day=>day.status==="planned"&&day.date<today);
    const upcoming=allDays.filter(day=>day.status==="planned"&&day.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
    let recovery="";
    if(upcoming){
      const recent=state.workouts.filter(workout=>String(workout.muscle||"").toLowerCase()===String(upcoming.focus||"").toLowerCase()).sort((a,b)=>b.date.localeCompare(a.date))[0];
      if(recent){
        const days=Math.floor((dateFromKey(today)-dateFromKey(recent.date))/86400000);
        if(days<2)recovery="<p class='planner-smart-note'>Recovery check: your last "+safe(upcoming.focus)+" session was "+(days===0?"today":days+" day(s) ago")+". Check soreness and movement quality before repeating hard work.</p>";
      }
    }
    return "<section class='planner-smart-review'><div><span class='eyebrow'>PLANNER INTELLIGENCE</span><strong>"+(missed.length?missed.length+" missed session(s) need a new date":"Your plan is up to date")+"</strong><small>Missed sessions are never silently deleted. Reschedule them around your chosen training days.</small></div>"+(missed.length?"<button class='btn btn-secondary btn-small' data-action='reschedule-missed-workouts'>Reschedule missed</button>":"")+"</section>"+recovery;
  }
  function rescheduleMissedWorkouts() {
    const plan=state.workoutPlanner.activePlan;if(!plan)return;
    const today=dateKey(),days=(plan.weeks||[]).flatMap(week=>week.days||[]);
    const missed=days.filter(day=>day.status==="planned"&&day.date<today).sort((a,b)=>a.date.localeCompare(b.date));
    if(!missed.length){toast("No missed sessions to reschedule.");return;}
    const selected=state.workoutPlanner.config.trainingDays||[];
    const weekdays=selected.length?selected:PLANNER_DAYS;
    const occupied=new Set(days.filter(day=>day.date>=today&&!missed.includes(day)).map(day=>day.date));
    let cursor=new Date();cursor.setDate(cursor.getDate()+1);
    let moved=0;
    for(const day of missed){
      let found="";
      for(let attempt=0;attempt<90;attempt++){
        const key=dateKey(cursor),weekday=PLANNER_DAYS[(cursor.getDay()+6)%7];
        if(weekdays.includes(weekday)&&!occupied.has(key)){found=key;break;}
        cursor.setDate(cursor.getDate()+1);
      }
      if(!found)break;
      day.rescheduledFrom=day.date;day.date=found;occupied.add(found);moved++;cursor.setDate(cursor.getDate()+1);
    }
    saveState();render();toast(moved+" missed session(s) moved to your next available training day(s).");
  }
  function renderAdaptiveWorkoutPlanner() {
    const planner=state.workoutPlanner||normaliseWorkoutPlanner(null),config=planner.config||STARTER.workoutPlanner.config,plan=planner.activePlan;
    let content="<div class='planner-empty'><div class='planner-empty-icon'>✳</div><h3>Your next 8 weeks, planned</h3><p>Choose your training days, split and available gym equipment. FitCheck builds a week-by-week plan with muscle-focused exercise rotation and equipment-aware alternatives.</p><button type='button' class='btn btn-primary btn-small' data-action='generate-workout-plan'>Generate my 8-week plan</button></div>";
    if(plan&&Array.isArray(plan.weeks)&&plan.weeks.length){plannerWeekIndex=clamp(plannerWeekIndex,0,plan.weeks.length-1);const week=plan.weeks[plannerWeekIndex];
      const tabs=plan.weeks.map((item,i)=>"<button class='planner-week-tab "+(i===plannerWeekIndex?"active":"")+"' data-action='select-planner-week' data-week-index='"+i+"'><span>W"+item.number+"</span><small>"+(item.days.some(x=>x.status==="completed")?item.days.filter(x=>x.status==="completed").length+"/"+item.days.length:"Plan")+"</small></button>").join("");
      content="<div class='planner-week-nav'><button class='icon-button' data-action='planner-week-prev' "+(plannerWeekIndex===0?"disabled":"")+" aria-label='Previous week'>‹</button><div class='planner-week-tabs'>"+tabs+"</div><button class='icon-button' data-action='planner-week-next' "+(plannerWeekIndex===plan.weeks.length-1?"disabled":"")+" aria-label='Next week'>›</button></div>"+renderPlannerWeek(week,plannerWeekIndex);
    }
    return "<section class='panel adaptive-workout-planner'><div class='planner-main-head'><div><span class='eyebrow'>FITCHECK · ADAPTIVE WORKOUT PLANNER</span><h2>Plan your next training cycle</h2><p>Eight weeks of muscle-focused exercise rotation, your gym equipment and workout-history cues.</p></div><div class='planner-head-actions'><span class='tag'>8-WEEK CYCLE</span><button type='button' class='btn btn-secondary btn-small' data-action='generate-workout-plan'>"+(plan?"Regenerate plan":"Build my plan")+" ✦</button></div></div>"+plannerPreferencesMarkup(config)+(plan?"<div class='planner-active-plan'><div class='planner-plan-meta'><span><b>Current plan</b> · Starts "+prettyDate(plan.startDate,{day:"numeric",month:"short",year:"numeric"})+"</span><span>"+plan.weeks.length+" weeks · "+safe(config.splitStyle==="automatic"?"Automatic split":"Custom split")+"</span></div>"+content+"</div>":content)+renderPlannerSmartReview()+"<p class='planner-footnote'>The planner uses saved preferences and workout-history cues. Exercise variation is for training variety, not a requirement to change every movement; repeat a movement when you need a consistent strength comparison.</p></section>";
  }
  function saveWorkoutPlannerPreferences() {
    const form=$("#workout-plan-config");if(!form)return false;const config=plannerConfigFromForm(form);
    if(!config.trainingDays.length){toast("Choose at least one training day.");return false;}
    if(!config.equipment.length){toast("Select at least one equipment option.");return false;}
    state.workoutPlanner=normaliseWorkoutPlanner(state.workoutPlanner);state.workoutPlanner.config=config;saveState();render();toast("Workout planner preferences saved.");return true;
  }
  function generateWorkoutPlan() {
    const form=$("#workout-plan-config");
    const settings=$(".planner-settings");
    if(!form){
      if(settings)settings.open=true;
      toast("Open Plan preferences & gym equipment, then try again.");
      return;
    }
    try {
      const config=plannerConfigFromForm(form);
      if(!config.trainingDays.length){
        if(settings)settings.open=true;
        toast("Select at least one training day in Plan preferences.");
        return;
      }
      if(!config.equipment.length){
        if(settings)settings.open=true;
        toast("Select at least one equipment option.");
        return;
      }
      let assignedDefaults=0;
      if(config.splitStyle!=="automatic"){
        const dayDefaults={Monday:"Back",Tuesday:"Chest",Wednesday:"Shoulders",Thursday:"Arms",Friday:"Legs",Saturday:"Core",Sunday:"Full body"};
        config.trainingDays.forEach(day=>{
          if(!config.dayMuscles[day]||config.dayMuscles[day]==="Rest"){
            config.dayMuscles[day]=dayDefaults[day]||"Full body";
            assignedDefaults++;
          }
        });
      }
      const scheduled=plannerScheduledDays(config);
      if(!scheduled.length){
        if(settings)settings.open=true;
        toast("Choose a muscle group for at least one selected training day.");
        return;
      }
      if(state.workoutPlanner.activePlan&&!confirm("Create a new 8-week plan? Completed workout history stays safe, but the current plan and manual substitutions will be replaced."))return;
      const previousConfig=state.workoutPlanner.config;
      const previousPlan=state.workoutPlanner.activePlan;
      state.workoutPlanner.config=config;
      const nextPlan=generateWorkoutPlanFromConfig(config);
      if(!nextPlan.weeks.length||!nextPlan.weeks.some(week=>week.days&&week.days.length)){
        state.workoutPlanner.config=previousConfig;
        throw new Error("No training sessions were created. Check your training days and split.");
      }
      state.workoutPlanner.activePlan=nextPlan;
      if(!saveState()){
        state.workoutPlanner.config=previousConfig;
        state.workoutPlanner.activePlan=previousPlan;
        return;
      }
      plannerWeekIndex=0;
      render();
      toast(assignedDefaults
        ?"Your 8-week plan is ready. Default muscle groups were assigned to "+assignedDefaults+" selected day(s) that were set to Rest."
        :"Your 8-week workout plan is ready.");
    } catch(error) {
      console.error("FitCheck workout plan generation failed:",error);
      toast("Plan couldn't be generated: "+String(error&&error.message||"Please check your planner settings."));
      if(settings)settings.open=true;
    }
  }
  function openPlannerExerciseReplacement(weekIndex,dayId,exerciseId) {
    const plan=state.workoutPlanner.activePlan,week=plan&&plan.weeks[weekIndex],day=week&&week.days.find(x=>x.id===dayId),current=day&&day.exercises.find(x=>x.id===exerciseId);if(!current)return;
    const gear=state.workoutPlanner.config.equipment||[];
    const options=plannerCatalogFor(current.muscle,gear).filter(x=>x.name!==current.name).sort((a,b)=>Number(b.pattern===current.pattern)-Number(a.pattern===current.pattern));
    const list=options.map(x=>{const similar=x.pattern===current.pattern;return "<div class='planner-replacement-option'><div><strong>"+safe(x.name)+"</strong><small>"+safe(plannerEquipmentLabel(x.equipment))+" · "+(similar?"Similar movement":"Other "+safe(current.muscle)+" variation")+"</small></div><button class='btn btn-primary btn-small' data-action='choose-planner-replacement' data-week-index='"+weekIndex+"' data-day-id='"+safe(dayId)+"' data-exercise-id='"+safe(exerciseId)+"' data-name='"+safe(x.name)+"'>Choose</button></div>";}).join("");
    const unavailable="<div class='planner-unavailable-row'><span>Don't have "+safe(plannerEquipmentLabel(current.equipment))+" at this gym?</span><button type='button' class='btn btn-ghost btn-small' data-action='mark-planner-equipment-unavailable' data-equipment='"+safe(current.equipment)+"'>Update equipment</button></div>";
    openModal("Replace "+current.name,"<div class='planner-replacement-modal'><p>All alternatives for your selected equipment are shown. Similar movement patterns appear first, followed by other "+safe(current.muscle)+" variations.</p>"+(list||"<p class='small-note'>No alternatives match your selected equipment. Add more equipment in workout planner preferences.</p>")+unavailable+"</div>","EXERCISE SUBSTITUTION");
  }
  function choosePlannerReplacement(button) {
    const plan=state.workoutPlanner.activePlan,week=plan&&plan.weeks[num(button.dataset.weekIndex)],day=week&&week.days.find(x=>x.id===button.dataset.dayId),current=day&&day.exercises.find(x=>x.id===button.dataset.exerciseId);if(!current)return;
    const replacement=(PLANNER_CATALOG[current.muscle]||[]).find(x=>x[0]===button.dataset.name);if(!replacement)return;
    const old=current.name;current.name=replacement[0];current.equipment=replacement[1];current.pattern=replacement[2];current.isManualReplacement=true;current.replacedFrom=old;
    saveState();closeModal();render();toast(old+" replaced with "+current.name+".");
  }
  function markPlannerEquipmentUnavailable(equipment) {
    const config=state.workoutPlanner.config;config.equipment=(config.equipment||[]).filter(x=>x!==equipment);if(!config.equipment.length)config.equipment.push("bodyweight");
    const plan=state.workoutPlanner.activePlan;let replacements=0;
    if(plan)plan.weeks.forEach(week=>week.days.forEach(day=>day.exercises.forEach(exercise=>{
      if(exercise.equipment!==equipment)return;
      let options=plannerCatalogFor(exercise.muscle,config.equipment).filter(x=>x.pattern===exercise.pattern&&x.name!==exercise.name);
      if(!options.length)options=plannerCatalogFor(exercise.muscle,config.equipment).filter(x=>x.name!==exercise.name);
      if(!options.length)return;
      const pick=options[(week.number+day.exercises.indexOf(exercise))%options.length];
      exercise.replacedFrom=exercise.name;exercise.name=pick.name;exercise.equipment=pick.equipment;exercise.pattern=pick.pattern;exercise.isManualReplacement=true;replacements++;
    })));
    if(plan)plan.config=clone(config);saveState();closeModal();render();toast(replacements?plannerEquipmentLabel(equipment)+" removed. "+replacements+" planned exercise(s) updated.":plannerEquipmentLabel(equipment)+" removed from future plans.");
  }
  function startPlannedWorkout(weekIndex,dayId) {
    const plan=state.workoutPlanner.activePlan,week=plan&&plan.weeks[weekIndex],day=week&&week.days.find(x=>x.id===dayId);if(!day)return;
    const exercises=day.exercises.map(exercise=>{
      const previous=previousExercise(exercise.name,day.date),reps=Number(String(exercise.repRange).match(/\d+/)?.[0]||10),load=previous?previous.weight:0;
      return {name:exercise.name,sets:exercise.sets,reps:String(reps),load:load,setDetails:Array.from({length:exercise.sets},()=>({reps:reps,weight:load}))};
    });
    const workout={id:"",name:day.title,muscle:day.focus,date:dateKey(),duration:state.workoutPlanner.config.sessionMinutes,notes:"Created from FitCheck's 8-week planner · Week "+week.number,exercises:exercises,plannerWeekIndex:weekIndex,plannerDayId:day.id};
    startLiveWorkout(workout);
  }
  function skipPlannedWorkout(weekIndex,dayId) {
    const plan=state.workoutPlanner.activePlan,week=plan&&plan.weeks[weekIndex],day=week&&week.days.find(x=>x.id===dayId);if(!day)return;
    if(day.status==="completed"){toast("This workout is already completed.");return;}
    day.status="skipped";saveState();render();toast(day.day+" marked as skipped.");
  }
  function markPlannerDayComplete(weekIndex,dayId,workoutId) {
    const plan=state.workoutPlanner.activePlan,week=plan&&plan.weeks[weekIndex],day=week&&week.days.find(x=>x.id===dayId);if(day){day.status="completed";day.completedWorkoutId=workoutId;}
  }

  function startLiveWorkout(template) {
    if(!template||!Array.isArray(template.exercises)||!template.exercises.length){toast("Choose a planned workout or saved routine with exercises first.");return;}
    if(state.activeWorkout&&!confirm("Replace the workout currently in progress? Its completed sets will not be saved to workout history."))return;
    const exercises=template.exercises.map(exercise=>{
      const details=normaliseSets(exercise);
      const fallbackCount=Math.max(1,Math.min(12,num(exercise.sets)||3));
      const fallbackReps=Number(String(exercise.repRange||exercise.reps||"12").match(/\d+/)?.[0]||12);
      const sets=(details.length?details:Array.from({length:fallbackCount},()=>({reps:fallbackReps,weight:num(exercise.load),rpe:0}))).map(set=>({reps:num(set.reps)||12,weight:num(set.weight),rpe:num(set.rpe),done:false}));
      return {name:String(exercise.name||"Exercise").slice(0,70),sets};
    });
    state.activeWorkout={id:makeId(),name:String(template.name||"Training session"),muscle:template.muscle||"Full body",date:dateKey(),startedAt:Date.now(),notes:String(template.notes||""),plannerWeekIndex:template.plannerWeekIndex,plannerDayId:template.plannerDayId,exercises};
    saveState();currentPage="workouts";render();window.scrollTo({top:0,behavior:"smooth"});toast("Live workout started. Complete each set as you train.");
  }
  function renderLiveWorkoutPanel() {
    const live=state.activeWorkout;if(!live)return "";
    const total=live.exercises.reduce((sum,exercise)=>sum+exercise.sets.length,0);
    const done=live.exercises.reduce((sum,exercise)=>sum+exercise.sets.filter(set=>set.done).length,0);
    const pct=total?Math.round(done/total*100):0;
    const cards=live.exercises.map((exercise,exerciseIndex)=>"<article class='live-exercise-card'><div class='live-exercise-head'><label class='live-exercise-name'><span>Exercise</span><input type='text' maxlength='70' value='"+safe(exercise.name)+"' data-live-exercise-name data-exercise-index='"+exerciseIndex+"'></label><button class='btn btn-ghost btn-small' data-action='remove-live-exercise' data-exercise-index='"+exerciseIndex+"'>Remove</button></div><div class='live-set-list'>"+exercise.sets.map((set,setIndex)=>"<div class='live-set-row "+(set.done?"is-done":"")+"'><span class='live-set-number'>"+(setIndex+1)+"</span><label>Reps<input type='number' min='1' max='200' value='"+safe(set.reps)+"' data-live-reps data-exercise-index='"+exerciseIndex+"' data-set-index='"+setIndex+"'></label><label>Load kg<input type='number' min='0' max='500' step='0.5' value='"+safe(set.weight)+"' data-live-weight data-exercise-index='"+exerciseIndex+"' data-set-index='"+setIndex+"'></label><button class='btn "+(set.done?"btn-secondary":"btn-primary")+" btn-small' data-action='toggle-live-set' data-exercise-index='"+exerciseIndex+"' data-set-index='"+setIndex+"'>"+(set.done?"✓ Done":"Complete")+"</button></div>").join("")+"<button class='inline-link live-add-set' data-action='add-live-set' data-exercise-index='"+exerciseIndex+"'>＋ Add set</button></div></article>").join("");
    const elapsed=Math.max(0,Math.floor((Date.now()-num(live.startedAt))/1000));
    return "<section class='panel live-workout-panel'><div class='live-workout-top'><div><span class='eyebrow'>LIVE WORKOUT · IN PROGRESS</span><h2>"+safe(live.name)+"</h2><p>"+safe(live.muscle)+" · Started "+new Date(live.startedAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})+"</p></div><div class='live-workout-clock' id='live-workout-clock'>"+formatClock(elapsed)+"</div></div><div class='live-progress-line'><div><span>"+done+" of "+total+" sets complete</span><strong>"+pct+"%</strong></div><div class='progress-track'><div class='progress-fill' style='width:"+pct+"%'></div></div></div><div class='live-exercise-list'>"+cards+"</div><div class='live-rest-controls'><div><span>Rest timer</span><strong id='live-rest-timer'>"+formatClock(restRemaining)+"</strong></div><div><button class='btn btn-ghost btn-small' data-action='rest-preset' data-seconds='60'>60s</button><button class='btn btn-ghost btn-small' data-action='rest-preset' data-seconds='90'>90s</button><button class='btn btn-ghost btn-small' data-action='rest-preset' data-seconds='120'>120s</button><button class='btn btn-secondary btn-small' id='live-rest-start-button' data-action='rest-start'>"+(restInterval?"Pause":"Start")+"</button><button class='btn btn-ghost btn-small' data-action='rest-reset'>Reset</button></div></div><div class='live-workout-actions'><button class='btn btn-secondary btn-small' data-action='add-live-exercise'>＋ Add exercise</button><button class='btn btn-ghost btn-small' data-action='discard-live-workout'>Discard</button><button class='btn btn-primary' data-action='finish-live-workout'>Finish workout</button></div><p class='small-note'>Your session is saved locally while in progress. Only sets marked Done are included when you finish.</p></section>";
  }
  function toggleLiveSet(exerciseIndex,setIndex) {
    const live=state.activeWorkout,exercise=live&&live.exercises[exerciseIndex],set=exercise&&exercise.sets[setIndex];if(!set)return;
    set.done=!set.done;
    if(set.done){restPreset=90;restRemaining=90;if(restInterval!==null)stopRestTimer();startRestTimer();}
    saveState();render();
  }
  function finishLiveWorkout() {
    const live=state.activeWorkout;if(!live)return;
    const exercises=live.exercises.map(exercise=>{
      const sets=exercise.sets.filter(set=>set.done).map(set=>({reps:num(set.reps),weight:num(set.weight),rpe:num(set.rpe)}));
      return {name:exercise.name,sets:sets.length,reps:sets.map(set=>set.reps).join(" / "),load:sets.length?sets[sets.length-1].weight:0,setDetails:sets};
    }).filter(exercise=>exercise.sets>0);
    if(!exercises.length){toast("Complete at least one working set before finishing.");return;}
    const duration=Math.max(1,Math.round((Date.now()-live.startedAt)/60000));
    const workout={id:makeId(),createdAt:new Date().toISOString(),date:live.date||dateKey(),name:live.name,muscle:live.muscle,duration,notes:live.notes||"",exercises};
    if(live.plannerDayId&&live.plannerWeekIndex!==undefined){workout.plannerWeekIndex=live.plannerWeekIndex;workout.plannerDayId=live.plannerDayId;if(state.workoutPlanner.activePlan)markPlannerDayComplete(num(live.plannerWeekIndex),live.plannerDayId,workout.id);}
    state.workouts.push(workout);state.activeWorkout=null;
    if(restInterval!==null)stopRestTimer();
    saveState();render();toast("Workout saved. "+exercises.length+" exercises · "+duration+" min. Great work!");
  }
  function discardLiveWorkout() {
    if(!state.activeWorkout)return;
    if(!confirm("Discard this live workout? Completed sets in this session will not be added to your history."))return;
    state.activeWorkout=null;if(restInterval!==null)stopRestTimer();saveState();render();toast("Live workout discarded.");
  }
  function renderLiveWorkoutMiniBar() {
    const live=state.activeWorkout;if(!live)return "";
    const done=live.exercises.reduce((sum,exercise)=>sum+exercise.sets.filter(set=>set.done).length,0);
    const total=live.exercises.reduce((sum,exercise)=>sum+exercise.sets.length,0);
    return "<button class='live-mini-bar' data-page='workouts'><span class='live-mini-dot'></span><span><strong>Workout in progress</strong><small>"+safe(live.name)+" · "+done+"/"+total+" sets</small></span><b>Resume ↗</b></button>";
  }
  function renderActiveWorkoutPanel() { return renderLiveWorkoutPanel(); }

  function renderWorkoutModePanel() {
    const last=state.workouts.slice().sort((a,b)=>(b.createdAt||b.date||"").localeCompare(a.createdAt||a.date||""))[0];
    return "<section class='panel workout-mode-panel'><div class='panel-head'><div><span class='eyebrow'>SMART WORKOUT MODE</span><h2>Ready for your next session?</h2><div class='panel-sub'>Start fresh, repeat your last session or continue with a live workout.</div></div></div><div class='heading-actions'><button class='btn btn-primary btn-small' data-action='start-quick-workout'>＋ Start a workout</button>"+(last?"<button class='btn btn-secondary btn-small' data-action='repeat-last-workout'>Repeat last session</button><button class='btn btn-ghost btn-small' data-action='start-last-live'>Start last session live ↗</button>":"<span class='small-note'>Your last logged session will appear here once you save a workout.</span>")+"</div></section>";
  }

  function renderWorkouts() {
    const totalSets=state.workouts.reduce((sum,workout)=>
      sum+(workout.exercises||[]).reduce((all,exercise)=>all+normaliseSets(exercise).length,0),0);
    const minutes=state.workouts.reduce((sum,workout)=>sum+num(workout.duration),0);
    const insights=workoutInsightsOpen
      ? "<section class='panel progression-panel'><div class='panel-head'><div><span class='eyebrow'>SMART STRENGTH REVIEW</span><h2>Progressive overload tracker</h2><div class='panel-sub'>Compare your two latest logged sessions for each exercise using reps × load.</div></div><span class='tag'>TREND</span></div>"+renderProgressiveOverload()+"</section>"
      : "<section class='panel workout-insights-prompt'><div><span class='eyebrow'>OPTIONAL · PERFORMANCE</span><h2>Strength insights</h2><p>Load progression and personal records only when you need them.</p></div><button class='btn btn-secondary btn-small' data-action='toggle-workout-insights'>Show insights</button></section>";
    return "<div class='page-heading'><div><span class='eyebrow'>SHOW UP. PUT IN THE WORK.</span><h1>Workout studio</h1><p>Plan training days, log each working set and keep your strength moving.</p></div><div class='heading-actions'><button class='btn btn-secondary' data-action='add-workout'>＋ Quick log</button></div></div>"+
      "<div class='grid stats-grid'>"+statCard("Sessions logged",state.workouts.length,"total","Every session you record","↗")+statCard("Working sets",totalSets,"sets","Across all logged sessions","▤")+statCard("Training time",Math.round(minutes/60*10)/10,"hours","Based on logged duration","◷")+statCard("Exercise records",workoutInsightsOpen?bestExerciseRecords().length:"—","records","Load insights for your strongest sets","✳")+"</div>"+
      renderActiveWorkoutPanel()+renderAdaptiveWorkoutPlanner()+renderWorkoutModePanel()+insights+
      "<div class='grid workout-lower-grid'>"+renderWorkoutCalendar()+(workoutInsightsOpen?"<section class='panel'><div class='panel-head'><div><h2>Personal records</h2><div class='panel-sub'>Heaviest logged set by exercise</div></div><span class='tag'>STRENGTH</span></div>"+renderPersonalRecords()+"</section>":"")+"</div><div class='rest-timer-slot'>"+renderRestTimer()+"</div>"+
      "<section class='panel session-history-panel'><div class='panel-head'><div><h2>Session history</h2><div class='panel-sub'>Your latest sessions appear first. Older sessions remain saved.</div></div><button class='inline-link' data-action='add-workout'>＋ Log workout</button></div>"+renderWorkoutItems(state.workouts,true,10)+"</section>";
  }
  function foodItem(id) { return FOOD_LIBRARY.concat(state.customFoods).find(f=>f.id===id); }
  function foodCard(food) {
    const detail = "Fibre " + round(food.fiber) + "g · Ca " + round(food.calcium) + "mg · Iron " + round(food.iron) + "mg · K " + round(food.potassium) + "mg";
    const source = food.sourceUrl ? "<small class='food-source'><a href='"+safe(food.sourceUrl)+"' target='_blank' rel='noopener'>USDA FoodData Central ↗</a></small>" : "<small class='food-source'>FitCheck reference estimate</small>";
    const favourite=(state.favoriteFoods||[]).includes(food.id);
    return "<article class='food-card' data-food-card data-group='"+safe(food.group||"Other")+"' data-search='"+safe((food.name+" "+(food.group||"")).toLowerCase())+"'><div class='food-emoji'>"+safe(food.emoji||"🍽️")+"</div><div class='food-card-main'><strong>"+safe(food.name)+"</strong><span>"+safe(food.serving||"1 serving")+" · "+safe(food.group||"Food")+"</span><small>"+safe(detail)+"</small>"+source+"</div><div class='food-card-macros'><b>"+food.calories+" kcal</b><small>P "+food.protein+"g · C "+food.carbs+"g · F "+food.fat+"g</small><small>Vit C "+round(food.vitaminC)+"mg · B12 "+round(food.vitaminB12)+"µg</small></div><div class='food-card-actions'><button class='icon-button food-favorite "+(favourite?"is-favourite":"")+"' data-action='toggle-food-favorite' data-id='"+safe(food.id)+"' aria-label='"+(favourite?"Remove from favourites":"Add to favourites")+"' aria-pressed='"+String(favourite)+"'>"+(favourite?"★":"☆")+"</button><button class='btn btn-secondary btn-small' data-action='add-food' data-id='"+safe(food.id)+"'>＋ Add</button></div></article>";
  }
  function foodQuickCard(food) {
    const favourite=(state.favoriteFoods||[]).includes(food.id);
    return "<article class='food-quick-card'><span class='food-quick-emoji'>"+safe(food.emoji||"🍽️")+"</span><span class='food-quick-copy'><strong>"+safe(food.name)+"</strong><small>"+Math.round(num(food.calories))+" kcal · P "+round(food.protein)+" g</small></span><button class='icon-button food-favorite "+(favourite?"is-favourite":"")+"' data-action='toggle-food-favorite' data-id='"+safe(food.id)+"' aria-label='Toggle favourite'>"+(favourite?"★":"☆")+"</button><button class='btn btn-secondary btn-small' data-action='add-food' data-id='"+safe(food.id)+"'>＋ Add</button></article>";
  }
  function applyFoodFilters() {
    const query=($("#food-search")?.value||"").trim().toLowerCase();
    const category=$("#food-category-filter")?.value||"";
    const cards=$$("[data-food-card]");
    let visible=0;
    cards.forEach(card=>{
      const matchText=card.dataset.search.includes(query);
      const matchCategory=!category||card.dataset.group===category;
      card.hidden=!(matchText&&matchCategory);
      if(!card.hidden)visible++;
    });
    $$(".food-quick-section").forEach(section=>{section.hidden=Boolean(query||category);});
    const sections=$$("[data-food-section]");
    let visibleSections=0;
    sections.forEach((section,index)=>{
      const shown=$$("[data-food-card]",section).filter(card=>!card.hidden).length;
      section.hidden=shown===0;
      if(shown)visibleSections++;
      if(query||category) section.open=shown>0;
      else if(!section.hidden) section.open=index===0;
    });
    const count=$("#food-result-count");
    if(count)count.textContent="Showing "+visible+" of "+cards.length+" foods across "+visibleSections+" categories";
  }
    function savedMealCard(preset) {
    return "<article class='saved-meal-card'><div><strong>"+safe(preset.name)+"</strong><span>"+Math.round(preset.calories)+" kcal · "+round(preset.protein)+"g protein</span></div><button class='btn btn-primary btn-small' data-action='use-saved-meal' data-id='"+safe(preset.id)+"'>Add today</button><button class='icon-button' data-action='delete-saved-meal' data-id='"+safe(preset.id)+"' aria-label='Remove saved meal'>×</button></article>";
  }
  function renderPlanner() {
    const planned=state.plannedMeals.filter(item=>item.date>=dateKey()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,12);
    const templates=state.savedMeals.slice(0,4);
    const generated=planned.filter(item=>item.generatedBy==="fitcheck-indian-plan"&&item.date===dateKey());
    const planTotals=nutritionTotals(generated);
    const styleOptions=[["eggitarian","Eggitarian"],["vegetarian","Vegetarian"]];
    return "<section class='panel smart-meal-planner'><div class='panel-head'><div><span class='eyebrow'>PLAN AHEAD</span><h2>Indian smart meal planner</h2><div class='panel-sub'>Build a practical one-day plan from FitCheck food portions and your nutrition targets.</div></div><button class='btn btn-secondary btn-small' data-action='plan-meal'>＋ Plan meal</button></div>"+
      "<div class='indian-plan-controls'><label><span>Food preference</span><select id='meal-plan-style'>"+styleOptions.map(option=>"<option value='"+option[0]+"' "+(option[0]==="eggitarian"?"selected":"")+">"+option[1]+"</option>").join("")+"</select></label><label><span>Budget style</span><select id='meal-plan-budget'><option value='budget'>Budget-friendly</option><option value='balanced'>Balanced variety</option></select></label><button class='btn btn-primary btn-small' data-action='generate-indian-plan'>Generate today's plan ✦</button></div>"+
      (generated.length?"<div class='indian-plan-summary'><div><span>Today's suggested plan</span><strong>"+Math.round(planTotals.calories)+" kcal · "+round(planTotals.protein)+" g protein</strong><small>Target: "+num(state.targets.calories)+" kcal · "+num(state.targets.protein)+" g protein. Adjust portions to suit your appetite and actual preparation.</small></div><span class='tag'>"+generated.length+" MEALS</span></div>":"<p class='small-note planner-hint'>The generator uses Indian staples such as dal, roti, rice, curd, chilla, soya, chana and eggs. It creates suggestions, not a medical diet prescription.</p>")+
      (templates.length?"<div class='meal-template-row'><span>Quick plan from saved meals</span>"+templates.map(item=>"<button class='meal-template-chip' data-action='plan-saved-meal' data-id='"+safe(item.id)+"'>＋ "+safe(item.name)+"</button>").join("")+"</div>":"")+
      (planned.length?"<div class='planned-meals'>"+planned.map(item=>"<div class='planned-meal'><div class='planned-meal-copy'><strong>"+safe(item.name)+"</strong><span>"+prettyDate(item.date,{weekday:"short",day:"numeric",month:"short"})+" · "+safe(item.time||"Any time")+" · "+safe(item.category)+(item.generatedBy==="fitcheck-indian-plan"?" · FitCheck suggestion":"")+"</span><small>"+(item.calories||item.protein||item.carbs||item.fat?Math.round(num(item.calories))+" kcal · P "+round(item.protein)+" g · C "+round(item.carbs)+" g · F "+round(item.fat)+" g":"Macros not set yet")+"</small>"+(Array.isArray(item.ingredients)&&item.ingredients.length?"<em>"+item.ingredients.map(ingredient=>safe(ingredient.name)+" × "+safe(ingredient.quantity)+" ("+safe(ingredient.serving)+")").join(" · ")+"</em>":"")+"</div><div class='planned-meal-actions'><button class='btn btn-primary btn-small' data-action='log-planned-meal' data-id='"+safe(item.id)+"'>Log now</button><button class='icon-button' data-action='delete-planned-meal' data-id='"+safe(item.id)+"' aria-label='Remove planned meal'>×</button></div></div>").join("")+"</div>":emptyState("▦","No upcoming meals","Generate an Indian plan or add a meal above.","Plan a meal","plan-meal"))+"</section>";
  }
  function renderNutrition() {
    const meals=todayMeals(),totals=nutritionTotals(meals),targets=state.targets,dates=[...new Set(state.meals.map(x=>x.date))].sort().reverse().slice(0,7);
    const foods=FOOD_LIBRARY.concat(state.customFoods);
    const categories=[...new Set(foods.map(food=>food.group||"Other"))].sort((a,b)=>a.localeCompare(b));
    const favouriteItems=(state.favoriteFoods||[]).map(id=>foods.find(food=>food.id===id)).filter(Boolean).slice(0,8);
    const recentItems=[...new Map(state.meals.slice().sort((a,b)=>String(b.createdAt||b.date+" "+(b.time||"")).localeCompare(String(a.createdAt||a.date+" "+(a.time||"")))).map(meal=>{
      const food=foods.find(item=>item.id===meal.foodId)||foods.find(item=>item.name.toLowerCase()===String(meal.name||"").toLowerCase());
      return food?[food.id,food]:null;
    }).filter(Boolean))].map(entry=>entry[1]).filter(food=>!favouriteItems.some(item=>item.id===food.id)).slice(0,6);
    const quickFoodSection=(title,items)=>items.length?"<section class='food-quick-section'><div class='food-quick-heading'><strong>"+title+"</strong><span>"+items.length+"</span></div><div class='food-quick-list'>"+items.map(foodQuickCard).join("")+"</div></section>":"";
    const foodSections=categories.map((category,index)=>{
      const items=foods.filter(food=>(food.group||"Other")===category);
      return "<details class='food-category-section' data-food-section='"+safe(category)+"' "+(index===0?"open":"")+"><summary class='food-category-heading'><span class='food-category-name'>"+safe(category)+"</span><span class='food-category-count'>"+items.length+" foods</span><span class='food-category-chevron' aria-hidden='true'>⌄</span></summary><div class='food-category-grid'>"+items.map(foodCard).join("")+"</div></details>";
    }).join("");
    return "<div class='page-heading'><div><span class='eyebrow'>NUTRITION</span><h1>Food & nutrition</h1><p>Log meals and keep track of your daily intake.</p></div><div class='heading-actions'><button class='btn btn-primary' data-action='add-meal'>＋ Custom meal</button></div></div>"+
      "<div class='grid stats-grid'>"+statCard("Calories",Math.round(totals.calories),"kcal","Target: "+targets.calories+" kcal","◉")+statCard("Protein",round(totals.protein),"g","Target: "+targets.protein+" g","✳")+statCard("Carbohydrates",round(totals.carbs),"g","Target: "+targets.carbs+" g","⌁")+statCard("Fat",round(totals.fat),"g","Target: "+targets.fat+" g","◍")+"</div>"+
      "<section class='panel food-library-panel'><div class='panel-head'><div><h2>Food library</h2><div class='panel-sub'>"+foods.length+" foods available. Search by food name or filter by category.</div></div><button class='btn btn-secondary btn-small' data-action='add-custom-food'>＋ Custom food</button></div>"+
      "<div class='food-library-controls'><input class='search-input' id='food-search' type='search' placeholder='Search roti, rice, paneer, eggs, milk...' autocomplete='off'><select class='search-input food-category-filter' id='food-category-filter' aria-label='Filter foods by category'><option value=''>All categories</option>"+categories.map(category=>"<option value='"+safe(category)+"'>"+safe(category)+"</option>").join("")+"</select></div>"+quickFoodSection("Favourites",favouriteItems)+quickFoodSection("Recently logged",recentItems)+"<small class='food-result-count' id='food-result-count'>Showing "+foods.length+" of "+foods.length+" foods</small><div class='food-library-sections' id='food-library-grid'>"+foodSections+"</div></section><p class='nutrition-source-note'>Nutrition references include <a href='https://fdc.nal.usda.gov/' target='_blank' rel='noopener'>USDA FoodData Central</a>, <a href='https://www.nin.res.in/ebooks/IFCT2017.pdf' target='_blank' rel='noopener'>ICMR–NIN Indian Food Composition Tables</a> and the <a href='https://www.anuvaad.org.in/indian-nutrient-databank/' target='_blank' rel='noopener'>Indian Nutrient Databank</a>. USDA entries link to their source record and use the stated household serving where available; other values are FitCheck reference estimates. Actual recipes, brands and portions vary.</p>"+
      "<div class='grid nutrition-two-col'><section class='panel'><div class='panel-head'><div><h2>Today's food diary</h2><div class='panel-sub'>"+prettyDate(dateKey(),{weekday:"long",day:"numeric",month:"long"})+" · "+meals.length+" entries</div></div><span class='tag'>TODAY</span></div>"+renderMealItems(meals,true)+"</section>"+
      "<section class='panel'><div class='panel-head'><div><h2>Macro targets</h2><div class='panel-sub'>Today's progress</div></div><button class='inline-link' data-page='settings'>Edit targets →</button></div><div class='macro-list'>"+macroRow("Calories",totals.calories,targets.calories,"","kcal")+macroRow("Protein",totals.protein,targets.protein,"","g")+macroRow("Carbs",totals.carbs,targets.carbs,"carbs","g")+macroRow("Fat",totals.fat,targets.fat,"fat","g")+"</div></section></div>"+
      "<section class='panel'><div class='panel-head'><div><h2>Saved meals</h2><div class='panel-sub'>One-tap logging for meals you often repeat</div></div></div>"+(state.savedMeals.length?"<div class='saved-meal-list'>"+state.savedMeals.map(savedMealCard).join("")+"</div>":emptyState("✳","No saved meals yet","Tick 'Save as quick meal' when adding a meal to keep it here."))+"</section>"+
      renderPlanner()+
      "<section class='panel'><div class='panel-head'><div><h2>Recent food log dates</h2><div class='panel-sub'>Your latest days with a saved entry</div></div></div>"+(dates.length?"<div class='table-scroll'><table class='data-table'><thead><tr><th>DATE</th><th>ENTRIES</th><th>CALORIES</th><th>PROTEIN</th></tr></thead><tbody>"+dates.map(key=>{const d=state.meals.filter(x=>x.date===key),t=nutritionTotals(d);return "<tr><td>"+prettyDate(key,{weekday:"short",day:"numeric",month:"short",year:"numeric"})+"</td><td>"+d.length+"</td><td>"+Math.round(t.calories)+" kcal</td><td>"+round(t.protein)+" g</td></tr>";}).join("")+"</tbody></table></div>":emptyState("◉","Nothing logged yet","Your saved food days appear here."))+"</section>";
  }

  function weightChart(items) {
    const rows=items.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-12);
    if(!rows.length)return "<div class='chart-empty'>Add weigh-ins to see your weight trend.</div>";
    let min=Math.min(...rows.map(x=>num(x.weight))),max=Math.max(...rows.map(x=>num(x.weight)));
    if(min===max){min-=1;max+=1;}
    const W=600,H=180,left=38,right=18,top=14,bottom=29,span=max-min;
    const points=rows.map((r,i)=>({x:rows.length===1?W/2:left+i*(W-left-right)/(rows.length-1),y:top+(max-num(r.weight))/span*(H-top-bottom),r}));
    const grid=[0,1,2].map(i=>{const y=top+i*(H-top-bottom)/2;return "<line class='chart-gridline' x1='"+left+"' y1='"+y+"' x2='"+(W-right)+"' y2='"+y+"'/><text class='chart-label' x='0' y='"+(y+3)+"'>"+round(max-i*span/2)+"</text>";}).join("");
    return "<svg viewBox='0 0 "+W+" "+H+"' role='img' aria-label='Weight progress chart'><defs><linearGradient id='chart-gradient' x1='0' x2='0' y1='0' y2='1'><stop offset='0%' stop-color='#c6f36b'/><stop offset='100%' stop-color='#c6f36b' stop-opacity='0'/></linearGradient></defs>"+grid+
      "<path class='chart-area' d='M "+points[0].x+" "+(H-bottom)+" L "+points.map(p=>p.x+" "+p.y).join(" L ")+" L "+points[points.length-1].x+" "+(H-bottom)+" Z'/>"+
      "<polyline class='chart-line' points='"+points.map(p=>p.x+","+p.y).join(" ")+"'/>"+points.map(p=>"<circle class='chart-point' cx='"+p.x+"' cy='"+p.y+"' r='4'><title>"+prettyDate(p.r.date)+" · "+round(p.r.weight)+" "+safe(state.profile.unit)+"</title></circle>").join("")+"</svg>";
  }
  function measurementSummary() {
    const latest=state.measurements.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
    const fields=[["waist","Waist"],["chest","Chest"],["arms","Arms"],["thigh","Thigh"]];
    if(!latest)return "<div class='measurement-empty'>No body measurements yet. Add a check-in to track changes beyond scale weight.</div>";
    return "<div class='measurement-grid'>"+fields.map(([key,label])=>"<div><span>"+label+"</span><strong>"+(latest[key]?round(latest[key])+" cm":"—")+"</strong></div>").join("")+"</div><p class='small-note'>Latest check-in · "+prettyDate(latest.date)+"</p>";
  }
  function renderWeeklyInsights() {
    const weekly=weeklyStats(),target=state.targets;
    const proteinPct=target.protein?Math.round(weekly.avgProtein/target.protein*100):0;
    const calPct=target.calories?Math.round(weekly.avgCalories/target.calories*100):0;
    return "<section class='panel'><div class='panel-head'><div><h2>Weekly insights</h2><div class='panel-sub'>Based on logged data from the last seven days.</div></div><span class='tag'>7 DAYS</span></div><div class='weekly-insight-grid'>"+
      "<div><strong>"+weekly.workouts.length+"</strong><span>training sessions</span><small>"+weekly.workoutDays+"/7 active days</small></div><div><strong>"+Math.round(weekly.avgProtein)+" g</strong><span>average protein</span><small>"+(weekly.loggedDays?proteinPct+"% of target on logged days":"No meals logged yet")+"</small></div><div><strong>"+weekly.proteinGoalDays+"/"+weekly.loggedDays+"</strong><span>protein goal days</span><small>Of days with food logs</small></div><div><strong>"+(weekly.avgWater/1000).toFixed(1)+" L</strong><span>average water</span><small>Daily average across the week</small></div></div>"+
      "<p class='small-note'>Nutrition averages use days with a food entry. Protein-goal consistency is measured only on logged days, so missing logs are not treated as zero intake.</p></section>";
  }
  function progressPhotoForm() {
    return "<form id='progress-photo-form'><div class='form-grid'><div class='form-field full'><label>Photo</label><input name='photo' type='file' accept='image/*' required><span class='form-hint'>Choose a clear progress photo. FitCheck compresses it and stores it privately in this browser.</span></div><div class='form-field'><label>Date</label><input name='date' type='date' value='"+dateKey()+"' required></div><div class='form-field'><label>Label</label><input name='label' maxlength='40' placeholder='e.g. Monthly check-in'></div></div><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save photo locally</button></div></form>";
  }
  function compressPhoto(dataUrl) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{
        const max=1000,scale=Math.min(1,max/Math.max(image.width,image.height));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
        const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0,canvas.width,canvas.height);
        resolve(canvas.toDataURL("image/jpeg",0.68));
      };
      image.onerror=()=>reject(new Error("Image could not be read"));image.src=dataUrl;
    });
  }
  function saveProgressPhoto(form) {
    const values=formValues(form),file=form.querySelector("input[name=photo]").files[0];
    if(!file){toast("Choose a photo first.");return;}
    if(!file.type.startsWith("image/")){toast("Choose an image file.");return;}
    const reader=new FileReader();
    reader.onload=async()=>{
      try{
        const data=await compressPhoto(reader.result),photo={id:makeId(),date:values.date,label:values.label.trim()||"Progress check-in",data};
        const used=state.progressPhotos.reduce((sum,x)=>sum+(x.data||"").length,0);
        if(used+data.length>3500000){toast("Photo storage is nearly full. Export a backup and remove older photos.");return;}
        state.progressPhotos.push(photo);saveState();closeModal();render();toast("Progress photo saved privately.");
      }catch(error){toast("Could not process that photo. Try another image.");}
    };
    reader.onerror=()=>toast("Could not read that photo.");reader.readAsDataURL(file);
  }
  function renderProgressPhotos() {
    if(!state.progressPhotos.length)return emptyState("▧","No progress photos yet","Save a private monthly check-in photo to compare changes over time.","＋ Add progress photo","add-progress-photo");
    return "<div class='progress-photo-grid'>"+state.progressPhotos.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(photo=>
      "<article class='progress-photo-card'><img src='"+safe(photo.data)+"' alt='Private progress check-in from "+safe(prettyDate(photo.date))+"' loading='eager'><div><strong>"+safe(photo.label)+"</strong><span>"+prettyDate(photo.date,{day:"numeric",month:"short",year:"numeric"})+"</span><button class='inline-link' data-action='delete-progress-photo' data-id='"+safe(photo.id)+"'>Remove</button></div></article>"
    ).join("")+"</div>";
  }

  function renderAdvancedAnalytics() {
    const days=lastSevenDays();
    const rows=days.map(day=>{
      const meals=state.meals.filter(item=>item.date===day.key),totals=nutritionTotals(meals);
      return {label:day.label,date:day.key,logged:meals.length>0,calories:Math.round(totals.calories),protein:Math.round(totals.protein),water:Math.round(num(state.waterByDate[day.key])/100)/10,workouts:state.workouts.filter(item=>item.date===day.key).length};
    });
    const barGroup=(title,key,unit,color)=>"<div class='analytics-chart-card'><div class='analytics-chart-title'><strong>"+title+"</strong><span>"+unit+"</span></div><div class='analytics-bars'>"+rows.map(row=>{
      const value=row[key],max=Math.max(1,...rows.map(item=>item[key]));
      const height=value?Math.max(5,value/max*100):2;
      const shown=key==="water"?value.toFixed(1):value;
      return "<div class='analytics-bar-column'><strong>"+(row.logged||key==="water"||key==="workouts"?shown:"—")+"</strong><div class='analytics-bar-track'><i class='"+color+"' style='height:"+height+"%'></i></div><small>"+row.label+"</small></div>";
    }).join("")+"</div></div>";
    const cutoff=new Date();cutoff.setDate(cutoff.getDate()-29);const cutoffKey=dateKey(cutoff);
    const recentWorkouts=state.workouts.filter(item=>item.date>=cutoffKey&&item.date<=dateKey());
    const recentSets=recentWorkouts.reduce((sum,workout)=>sum+(workout.exercises||[]).reduce((total,exercise)=>total+normaliseSets(exercise).length,0),0);
    const volume=recentWorkouts.reduce((sum,workout)=>sum+workoutVolume(workout),0);
    const waterGoalDays=rows.filter(item=>item.water*1000>=num(state.targets.water)&&num(state.targets.water)>0).length;
    const recentMeals=state.meals.filter(item=>item.date>=cutoffKey&&item.date<=dateKey());
    const nutritionByDate={};
    recentMeals.forEach(item=>{nutritionByDate[item.date]=nutritionByDate[item.date]||{calories:0,protein:0};nutritionByDate[item.date].calories+=num(item.calories);nutritionByDate[item.date].protein+=num(item.protein);});
    const nutritionDays=Object.values(nutritionByDate);
    const proteinGoalDays=nutritionDays.filter(day=>num(state.targets.protein)>0&&day.protein>=num(state.targets.protein)).length;
    const activeWorkoutDays=new Set(recentWorkouts.map(item=>item.date)).size;
    const weightPoints=state.weighIns.filter(item=>item.date>=cutoffKey&&item.date<=dateKey()).sort((a,b)=>a.date.localeCompare(b.date));
    const weightChange=weightPoints.length>1?round(weightPoints[weightPoints.length-1].weight-weightPoints[0].weight):null;
    const muscleTotals={};
    recentWorkouts.forEach(workout=>{
      const muscle=String(workout.muscle||"Other");
      muscleTotals[muscle]=(muscleTotals[muscle]||0)+workoutVolume(workout);
    });
    const muscleRows=Object.entries(muscleTotals).sort((a,b)=>b[1]-a[1]).slice(0,6);
    const maxMuscleVolume=Math.max(1,...muscleRows.map(row=>row[1]));
    const muscleMarkup=muscleRows.length?"<div class='muscle-volume-list'>"+muscleRows.map(([name,value])=>"<div class='muscle-volume-row'><div><strong>"+safe(name)+"</strong><span>"+Math.round(value).toLocaleString("en-IN")+" kg</span></div><div class='progress-track'><i style='width:"+(value/maxMuscleVolume*100)+"%'></i></div></div>").join("")+"</div>":"<p class='small-note'>Log workouts with muscle focus to see training distribution.</p>";
    const prMarkup=bestExerciseRecords().slice(0,5).map(item=>"<div class='strength-pr-row'><strong>"+safe(item.name)+"</strong><span>"+round(item.weight)+" kg × "+item.reps+" reps</span><small>"+prettyDate(item.date)+"</small></div>").join("")||"<p class='small-note'>Personal records appear after logging working sets.</p>";
    return "<section class='panel advanced-analytics-panel'><div class='panel-head'><div><span class='eyebrow'>TRENDS, NOT GUESSES</span><h2>Advanced analytics</h2><div class='panel-sub'>Seven-day daily trends, plus 30-day consistency and training totals.</div></div><span class='tag'>7D · 30D</span></div>"+
      "<div class='analytics-summary-grid'><div><strong>"+recentWorkouts.length+"</strong><span>sessions · 30 days</span></div><div><strong>"+activeWorkoutDays+"/30</strong><span>active training days</span></div><div><strong>"+Math.round(volume).toLocaleString("en-IN")+" kg</strong><span>training volume · 30 days</span></div><div><strong>"+proteinGoalDays+"/"+nutritionDays.length+"</strong><span>protein target days</span></div></div>"+
      "<div class='analytics-charts-grid'>"+barGroup("Calories","calories","kcal","calorie")+barGroup("Protein","protein","g","protein")+barGroup("Water","water","L","water")+barGroup("Training","workouts","sessions","workout")+"</div>"+
      "<div class='analytics-detail-strip'><span>Working sets <strong>"+recentSets+"</strong></span><span>Water goal <strong>"+waterGoalDays+"/7 days</strong></span><span>Weight change <strong>"+(weightChange===null?"Need 2 weigh-ins":(weightChange>0?"+":"")+weightChange+" "+safe(state.profile.unit))+"</strong></span></div>"+
      "<div class='analytics-focus-grid'><section><div class='analytics-focus-heading'><strong>Training volume by muscle</strong><span>Last 30 days</span></div>"+muscleMarkup+"</section><section><div class='analytics-focus-heading'><strong>Strength leaders</strong><span>Best logged set</span></div>"+prMarkup+"</section></div><p class='small-note'>Training volume is an estimate from logged reps × load. Protein-goal consistency uses logged nutrition days only. Weight change is not a body-fat measurement.</p></section>";
  }
  function renderProgress() {
    const weights=state.weighIns.slice().sort((a,b)=>a.date.localeCompare(b.date)),latest=weights[weights.length-1],previous=weights.length>1?weights[weights.length-2]:null;
    const delta=latest&&previous?round(latest.weight-previous.weight):null;
    const recent=weights.slice().reverse().slice(0,8);
    return "<div class='page-heading'><div><span class='eyebrow'>NOTICE THE LITTLE WINS</span><h1>Your progress</h1><p>Look at strength, measurements and habits together. One number never tells the whole story.</p></div><div class='heading-actions'><button class='btn btn-ghost' data-action='add-progress-photo'>＋ Progress photo</button><button class='btn btn-secondary' data-action='add-measurements'>＋ Body measurements</button><button class='btn btn-primary' data-action='add-weight'>＋ Weigh-in</button></div></div>"+
      "<div class='progress-summary'><div class='progress-tile'><span>Latest weight</span><strong>"+(latest?round(latest.weight)+" "+safe(state.profile.unit):"—")+"</strong><small>"+(latest?prettyDate(latest.date):"No weigh-ins yet")+"</small></div><div class='progress-tile'><span>Change from previous</span><strong>"+(delta===null?"—":(delta>0?"+":"")+delta+" "+safe(state.profile.unit))+"</strong><small>"+(delta===null?"Add another check-in to compare":"Latest vs previous")+"</small></div><div class='progress-tile'><span>Sessions logged</span><strong>"+state.workouts.length+"</strong><small>All-time training history</small></div></div>"+
      "<section class='panel' style='margin-top:16px'><div class='panel-head'><div><h2>Weight trend</h2><div class='panel-sub'>Most recent 12 weigh-ins · "+safe(state.profile.unit)+"</div></div><span class='tag'>PROGRESS</span></div><div class='chart-wrap'>"+weightChart(weights)+"</div></section>"+renderAdvancedAnalytics()+
      "<div class='grid progress-two-col'><section class='panel'><div class='panel-head'><div><h2>Body measurements</h2><div class='panel-sub'>Track waist, chest, arms and thigh in centimetres.</div></div><button class='inline-link' data-action='add-measurements'>＋ Add</button></div>"+measurementSummary()+"</section>"+renderWeeklyInsights()+"</div>"+
      "<section class='panel'><div class='panel-head'><div><h2>Weigh-in history</h2><div class='panel-sub'>Consistent conditions make comparisons more useful.</div></div></div>"+(recent.length?"<div class='table-scroll'><table class='data-table'><thead><tr><th>DATE</th><th>WEIGHT</th><th>NOTE</th><th></th></tr></thead><tbody>"+recent.map(x=>"<tr><td>"+prettyDate(x.date,{weekday:"short",day:"numeric",month:"short",year:"numeric"})+"</td><td><strong>"+round(x.weight)+" "+safe(state.profile.unit)+"</strong></td><td>"+safe(x.note||"—")+"</td><td><button class='inline-link' data-action='delete-weight' data-id='"+safe(x.id)+"'>Remove</button></td></tr>").join("")+"</tbody></table></div>":emptyState("⌁","Your progress starts here","Add a weigh-in to create your first trend line.","Add weigh-in","add-weight"))+"</section>"+
      (state.measurements.length?"<section class='panel'><div class='panel-head'><div><h2>Measurement history</h2><div class='panel-sub'>Saved body check-ins</div></div></div><div class='table-scroll'><table class='data-table'><thead><tr><th>DATE</th><th>WAIST</th><th>CHEST</th><th>ARMS</th><th>THIGH</th><th></th></tr></thead><tbody>"+state.measurements.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(x=>"<tr><td>"+prettyDate(x.date)+"</td><td>"+(x.waist||"—")+"</td><td>"+(x.chest||"—")+"</td><td>"+(x.arms||"—")+"</td><td>"+(x.thigh||"—")+"</td><td><button class='inline-link' data-action='delete-measurement' data-id='"+safe(x.id)+"'>Remove</button></td></tr>").join("")+"</tbody></table></div></section>":"")+
      "<section class='panel'><div class='panel-head'><div><h2>Progress photos</h2><div class='panel-sub'>Private check-ins stored in this browser only.</div></div><button class='inline-link' data-action='add-progress-photo'>＋ Add photo</button></div>"+renderProgressPhotos()+"</section>"+
      "<p class='small-note'>Body weight naturally fluctuates. Look at longer-term patterns rather than reacting to a single measurement.</p>";
  }

  function renderReminders() {
    const permission=("Notification" in window)?Notification.permission:"unsupported";
    const button=permission==="default"?"<button class='btn btn-primary btn-small' data-action='enable-notifications'>Enable notifications</button>":permission==="granted"?"<span class='tag'>NOTIFICATIONS ON</span>":"<span class='tag orange'>NOTIFICATIONS OFF</span>";
    const rows=state.reminders.slice().sort((a,b)=>a.time.localeCompare(b.time));
    return "<div class='page-heading'><div><span class='eyebrow'>A LITTLE NUDGE, RIGHT ON TIME</span><h1>Reminders</h1><p>Build routines for training, meals, water and recovery.</p></div><div class='heading-actions'><button class='btn btn-primary' data-action='add-reminder'>＋ Add reminder</button></div></div>"+
      "<div class='grid stats-grid'>"+statCard("Saved reminders",rows.length,"total","Your personal routine","◷")+statCard("Active reminders",rows.filter(x=>x.enabled).length,"active","Paused reminders stay saved","✓")+statCard("Notification access",permission==="granted"?"On":"Off","","Browser permission","◉")+statCard("Reminder storage","Local","only","Included in backups","⌑")+"</div>"+
      "<section class='panel'><div class='panel-head'><div><h2>Your reminder schedule</h2><div class='panel-sub'>Reminders are checked while FitCheck is open.</div></div>"+button+"</div><div class='notice reminder-notice'><strong>Heads up:</strong> browser notifications require permission. This local version cannot send alerts while the browser is completely closed.</div>"+
      (rows.length?"<div class='reminder-list'>"+rows.map(r=>"<article class='reminder-item "+(r.enabled?"":"is-disabled")+"'><div class='list-icon'>"+({Water:"♧",Meal:"◉",Workout:"↗",Supplements:"✳",Other:"◷"}[r.category]||"◷")+"</div><div class='reminder-copy'><strong>"+safe(r.title)+"</strong><span>"+safe(r.category)+" · "+(r.frequency==="weekdays"?"Weekdays":r.frequency==="once"?"Once · "+prettyDate(r.date):"Every day")+"</span></div><div class='reminder-time'>"+safe(r.time)+"<small>"+(r.enabled?"Active":"Paused")+"</small></div><button class='btn btn-ghost btn-small' data-action='toggle-reminder' data-id='"+safe(r.id)+"'>"+(r.enabled?"Pause":"Resume")+"</button><button class='icon-button' data-action='delete-reminder' data-id='"+safe(r.id)+"'>×</button></article>").join("")+"</div>":emptyState("◷","No reminders yet","Add reminders for the habits you want to keep.","＋ Add reminder","add-reminder"))+"</section>";
  }

  function habitCompletedOn(day,id) {
    const manual=state.habitChecks[day]||{};
    if(id==="water")return num(state.waterByDate[day])>=num(state.targets.water)&&num(state.targets.water)>0;
    if(id==="protein")return nutritionTotals(state.meals.filter(x=>x.date===day)).protein>=num(state.targets.protein)&&num(state.targets.protein)>0;
    if(id==="workout")return state.workouts.some(x=>x.date===day);
    if(id==="food")return state.meals.filter(x=>x.date===day).length>=3;
    return Boolean(manual[id]);
  }
  function habitStreak(id) {
    let cursor=new Date(),streak=0;
    if(!habitCompletedOn(dateKey(cursor),id))cursor.setDate(cursor.getDate()-1);
    for(let i=0;i<90;i++){
      if(!habitCompletedOn(dateKey(cursor),id))break;
      streak++;
      cursor.setDate(cursor.getDate()-1);
    }
    return streak;
  }
  function renderHabits() {
    const definitions=[
      {id:"water",title:"Hit water target",detail:"Reach "+Math.round(num(state.targets.water))+" ml of water",icon:"💧",automatic:true},
      {id:"protein",title:"Reach protein goal",detail:"Log "+round(num(state.targets.protein))+" g of protein",icon:"✳",automatic:true},
      {id:"workout",title:"Move your body",detail:"Log a workout or training session",icon:"↗",automatic:true},
      {id:"food",title:"Track your meals",detail:"Log at least 3 meals or snacks",icon:"◉",automatic:true},
      {id:"sleep",title:"7+ hours sleep",detail:"Mark this when you get enough sleep",icon:"☾",automatic:false},
      {id:"mobility",title:"Mobility or stretching",detail:"A few minutes of comfortable movement",icon:"⌁",automatic:false},
      {id:"fruitveg",title:"Fruit or vegetables",detail:"Include a fruit or vegetable serving",icon:"✿",automatic:false}
    ];
    const today=dateKey(),done=definitions.filter(x=>habitCompletedOn(today,x.id)).length;
    const days=lastSevenDays();
    return "<div class='page-heading'><div><span class='eyebrow'>CONSISTENCY BUILDS RESULTS</span><h1>Habit tracker</h1><p>Automatic habits read your FitCheck logs. Manual habits are yours to tick off.</p></div><div class='heading-actions'><span class='tag'>"+done+" / "+definitions.length+" TODAY</span></div></div>"+
      "<section class='panel habit-summary-panel'><div><span class='eyebrow'>TODAY'S CONSISTENCY</span><h2>"+Math.round(done/definitions.length*100)+"% completed</h2><p>"+done+" habits completed today. Aim for steady, repeatable routines.</p></div><div class='habit-summary-ring'><strong>"+done+"/"+definitions.length+"</strong><span>habits</span></div></section>"+
      "<section class='habit-card-grid'>"+definitions.map(h=>{
        const complete=habitCompletedOn(today,h.id),streak=habitStreak(h.id);
        const week=days.map(d=>({label:d.label,done:habitCompletedOn(d.key,h.id)}));
        const action=h.automatic?(h.id==="water"?"<button class='btn btn-ghost btn-small' data-action='add-water' data-ml='250'>＋ 250 ml</button>":h.id==="workout"?"<button class='btn btn-ghost btn-small' data-action='add-workout'>Log workout</button>":"<button class='btn btn-ghost btn-small' data-action='add-meal'>Log entry</button>"):"<button class='btn "+(complete?"btn-secondary":"btn-primary")+" btn-small' data-action='toggle-habit' data-id='"+h.id+"'>"+(complete?"✓ Completed":"Mark done")+"</button>";
        return "<article class='panel habit-card "+(complete?"habit-complete":"")+"'><div class='habit-card-top'><span class='habit-icon'>"+h.icon+"</span><span class='habit-status'>"+(complete?"DONE":"IN PROGRESS")+"</span></div><h3>"+h.title+"</h3><p>"+h.detail+"</p><div class='habit-streak'><strong>🔥 "+streak+"</strong><span>day streak</span></div><div class='habit-week-strip'>"+week.map(d=>"<span class='"+(d.done?"done":"")+"' title='"+d.label+"'>"+d.label+"</span>").join("")+"</div><div class='habit-card-footer'>"+action+"<small>"+(h.automatic?"Auto-tracked":"Manual check-in")+"</small></div></article>";
      }).join("")+"</section>"+
      "<section class='panel habit-note'><strong>Keep it realistic.</strong><p>Workout and protein habits are based on entries you actually log. Rest days are valid. The workout habit is a consistency signal, not a requirement to train every day.</p></section>";
  }

  function renderSettings() {
    const p=state.profile,t=state.targets;
    return "<div class='page-heading'><div><span class='eyebrow'>MAKE IT YOURS</span><h1>Settings</h1><p>Profile, daily targets, appearance and data backups.</p></div></div>"+
      "<section class='panel cloud-sync-panel'><div class='cloud-sync-main'><div class='cloud-sync-heading'><div class='cloud-sync-icon'>☁</div><div><h2>Google account & cloud sync</h2><p id='cloud-status-copy'>Sign in with the same Gmail on each device to keep your FitCheck data together.</p><div class='cloud-status-row'><span class='cloud-status-dot' id='cloud-status-dot' data-mode='local'></span><strong id='cloud-status-title'>Checking cloud setup…</strong></div></div></div><div class='cloud-sync-meta'><span id='cloud-last-synced'>Last synced: checking…</span><span id='cloud-pending-state'>Local copy is active</span></div></div><div class='cloud-sync-actions'><button class='btn btn-primary btn-small' type='button' data-cloud-action='login'>Continue with Google</button><button class='btn btn-secondary btn-small' type='button' data-cloud-action='sync-now' hidden>Sync now</button><button class='btn btn-ghost btn-small' type='button' data-cloud-action='logout' hidden>Sign out</button></div></section>"+
      "<div class='settings-grid'><section class='panel'><div class='panel-head'><div><h2>Personal profile</h2><div class='panel-sub'>Height and weight are prefilled from your previously shared stats. Edit them any time; Google sync keeps updates across devices.</div></div></div><form id='profile-form'><div class='form-grid'>"+
      "<div class='form-field full'><label for='profile-name'>Name or nickname</label><input id='profile-name' name='name' maxlength='40' value='"+safe(p.name)+"' placeholder='What should FitCheck call you?'></div>"+
      "<div class='form-field'><label for='profile-height'>Height (cm)</label><input id='profile-height' name='height' type='number' min='1' max='250' step='0.1' value='"+safe(p.height)+"'></div><div class='form-field'><label for='profile-weight'>Current weight ("+safe(p.unit)+")</label><input id='profile-weight' name='currentWeight' type='number' min='1' max='500' step='0.1' value='"+safe(p.currentWeight)+"'></div>"+
      "<div class='form-field'><label for='profile-unit'>Weight unit</label><select id='profile-unit' name='unit'><option value='kg' "+(p.unit==="kg"?"selected":"")+">Kilograms (kg)</option><option value='lb' "+(p.unit==="lb"?"selected":"")+">Pounds (lb)</option></select></div><div class='form-field'><label for='profile-goal'>Main focus</label><select id='profile-goal' name='goal'>"+["Body recomposition","Build muscle","Improve strength","General fitness","Improve endurance","Maintain routine"].map(g=>"<option "+(p.goal===g?"selected":"")+">"+g+"</option>").join("")+"</select></div></div><div class='modal-actions'><button class='btn btn-primary' type='submit'>Save profile</button></div></form>"+
      "<div class='divider'></div><div class='panel-head'><div><h2>Daily targets</h2><div class='panel-sub'>Editable starter values. They are not personal medical advice.</div></div></div><form id='targets-form'><div class='form-grid'>"+[["calories","Calories (kcal)"],["protein","Protein (g)"],["carbs","Carbohydrates (g)"],["fat","Fat (g)"],["water","Water (ml)"]].map(([k,l])=>"<div class='form-field'><label for='target-"+k+"'>"+l+"</label><input id='target-"+k+"' name='"+k+"' type='number' min='0' step='1' value='"+safe(t[k])+"'></div>").join("")+"</div><div class='modal-actions'><button class='btn btn-primary' type='submit'>Save targets</button></div></form></section>"+
      "<div><section class='panel theme-panel'><div class='panel-head'><div><h2>Color themes</h2><div class='panel-sub'>Pick a palette for the whole FitCheck experience. Your choice is saved automatically.</div></div><span class='theme-current-tag'>"+safe(themeOption(state.theme).name)+"</span></div><div class='theme-choice-row'>"+THEME_OPTIONS.map(option=>"<button type='button' class='theme-choice "+(state.theme===option.id?"selected":"")+"' data-action='set-theme' data-theme='"+option.id+"' aria-pressed='"+(state.theme===option.id?"true":"false")+"' title='Use "+safe(option.name)+" theme'><span class='theme-swatch swatch-"+option.id+"'><i></i><i></i><i></i></span><strong>"+safe(option.name)+"</strong><small>"+safe(option.description)+"</small></button>").join("")+"</div><p class='theme-save-note'>Theme preference syncs with your FitCheck account when Google cloud sync is connected.</p></section>"+
      "<section class='panel'><div class='panel-head'><div><h2>Your data</h2><div class='panel-sub'>Back up or move your records.</div></div></div><div class='notice'><strong>Your data stays yours.</strong><br>FitCheck keeps a local copy and, after Google sync is configured, stores account data in a private space protected by your Google sign-in.</div><p class='backup-guidance'>A backup is a private JSON copy of your profile, meals, workouts, measurements, reminders and locally stored progress photos. Store it somewhere safe. Restoring replaces this browser’s current records.</p><div class='setting-actions'><button class='btn btn-secondary' data-action='export-data'>↓ Export backup</button><button class='btn btn-ghost' data-action='import-data'>↑ Restore backup</button><input type='file' id='import-file' accept='application/json,.json' hidden></div><p class='backup-last-exported' id='backup-last-exported'>No backup exported on this device yet.</p><div class='divider'></div><div class='setting-row'><div><strong>Saved records</strong><span>Meals, workouts, routines, reminders and more</span></div><strong>"+(state.meals.length+state.workouts.length+state.weighIns.length+state.routines.length+state.reminders.length)+"</strong></div><div class='setting-row'><div><strong>Clear all local data</strong><span>This cannot be undone without a backup.</span></div><button class='btn btn-danger btn-small' data-action='clear-data'>Clear</button></div></section>"+
      "<section class='panel'><div class='panel-head'><div><h2>About FitCheck</h2></div></div><p class='small-note'>FitCheck is a personal tracking tool, not medical advice. Food library values are estimates. Use food labels for accuracy and consult a qualified professional for individualized targets.</p><p class='small-note'>Without Google sync, data stays in this browser. Connect the same Google account on each device for cloud sync; export a backup before clearing site data.</p></section></div></div>";
  }

  function updateConnectionState() {
    const node=$("#connection-state");if(!node)return;
    const online=navigator.onLine!==false;
    node.textContent=online?"Online":"Offline";
    node.dataset.state=online?"online":"offline";
    document.body.classList.toggle("is-offline",!online);
    node.title=online?"Internet connection available":"Offline mode · local tracking remains available";
  }
  window.addEventListener("online",()=>{updateConnectionState();toast("Back online. FitCheck will sync when your Google account is connected.");});
  window.addEventListener("offline",()=>{updateConnectionState();toast("You're offline. Local tracking is still available.");});
  function render() {
    const labels={dashboard:"Overview",workouts:"Workouts",nutrition:"Nutrition",progress:"Progress",habits:"Habits",reminders:"Reminders",settings:"Settings",ai:"AI Coach"};
    if(!labels[currentPage])currentPage="dashboard";
    state.theme=normalizeTheme(state.theme);document.body.dataset.theme=state.theme;document.body.classList.toggle("theme-light",themeOption(state.theme).mode==="light");
    $("#crumb-current").textContent=labels[currentPage];
    $$(".nav-link[data-page],.mobile-nav button[data-page]").forEach(b=>{const active=b.dataset.page===currentPage;b.classList.toggle("active",active);if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
    const name=state.profile.name||"Your profile";
    $("#profile-name-mini").textContent=name;
    $("#avatar-initial").textContent=(name.trim()[0]||"F").toUpperCase();
    $("#top-avatar").textContent=(name.trim()[0]||"F").toUpperCase();
    $("#today-label").textContent=new Date().toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});
    const themeButton=$("#theme-toggle");
    if(themeButton){themeButton.textContent="◐";themeButton.title="Cycle color theme · current: "+themeOption(state.theme).name;themeButton.setAttribute("aria-label",themeButton.title);}
    const views={dashboard:renderDashboard,workouts:renderWorkouts,nutrition:renderNutrition,progress:renderProgress,habits:renderHabits,reminders:renderReminders,settings:renderSettings,ai:()=>window.FitCheckAI?.renderPage?.() || "<section class='panel'>AI Coach is loading. Please try again.</section>"};
    const viewRoot=$("#view-root");
    try {
      viewRoot.innerHTML=(currentPage!=="workouts"?renderLiveWorkoutMiniBar():"")+views[currentPage]();
      viewRoot.dataset.page=currentPage;
    } catch(error) {
      console.error("FitCheck page render failed:",currentPage,error);
      viewRoot.dataset.page=currentPage;
      viewRoot.innerHTML="<section class='panel page-render-error' role='alert'><span class='eyebrow'>FITCHECK · RECOVERY</span><h2>This section couldn't load</h2><p>Your saved records have not been deleted. Refresh the app and try again.</p><div class='heading-actions'><button class='btn btn-primary btn-small' data-action='reload-app'>Reload FitCheck</button><button class='btn btn-ghost btn-small' data-page='dashboard'>Go to overview</button></div></section>";
    }
    updateConnectionState();
    if(currentPage==="settings" && window.FitCheckCloud && window.FitCheckCloud.refreshStatus) window.FitCheckCloud.refreshStatus();
  }

  function mealForm(food=null) {
    const now=new Date(),time=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    const name=food?food.name:"",cal=food?food.calories:"",protein=food?food.protein:0,carbs=food?food.carbs:0,fat=food?food.fat:0;
    const microKeys=["fiber","sugar","calcium","iron","potassium","vitaminA","vitaminC","vitaminD","vitaminB12"];
    const microInputs=microKeys.map(key=>"<input type='hidden' name='"+key+"' value='"+(food?num(food[key]):0)+"'>").join("");
    const microPreview=food?"<div class='form-field full micro-preview'><strong>Micronutrients included automatically</strong><span>Fibre "+round(food.fiber)+" g · Calcium "+round(food.calcium)+" mg · Iron "+round(food.iron)+" mg · Potassium "+round(food.potassium)+" mg</span><span>Vitamin A "+round(food.vitaminA)+" µg · C "+round(food.vitaminC)+" mg · D "+round(food.vitaminD)+" µg · B12 "+round(food.vitaminB12)+" µg</span></div>":"";
    return "<form id='meal-form' data-food-id='"+safe(food?food.id:"")+"'><div class='form-grid'><div class='form-field full'><label for='meal-name'>Food or meal name</label><input id='meal-name' name='name' required maxlength='70' value='"+safe(name)+"' placeholder='e.g. Paneer rice bowl'></div>"+
      "<div class='form-field'><label for='meal-category'>Meal type</label><select id='meal-category' name='category'>"+["Breakfast","Lunch","Snack","Dinner"].map(c=>"<option "+(food&&food.category===c?"selected":"")+">"+c+"</option>").join("")+"</select></div><div class='form-field'><label for='meal-date'>Date</label><input id='meal-date' name='date' type='date' value='"+dateKey()+"' required></div>"+
      "<div class='form-field'><label for='meal-time'>Time</label><input id='meal-time' type='time' name='time' value='"+time+"'></div><div class='form-field'><label for='meal-quantity'>Servings / quantity</label><input id='meal-quantity' name='quantity' type='number' min='0.1' max='30' step='0.1' value='1'></div>"+
      "<div class='form-field'><label for='meal-calories'>Calories (kcal)</label><input id='meal-calories' name='calories' type='number' min='0' step='1' value='"+safe(cal)+"' placeholder='Optional'></div><div class='form-field'><label for='meal-protein'>Protein (g)</label><input name='protein' type='number' min='0' step='0.1' value='"+safe(protein)+"'></div>"+
      "<div class='form-field'><label for='meal-carbs'>Carbs (g)</label><input name='carbs' type='number' min='0' step='0.1' value='"+safe(carbs)+"'></div><div class='form-field'><label for='meal-fat'>Fat (g)</label><input name='fat' type='number' min='0' step='0.1' value='"+safe(fat)+"'></div>"+microInputs+microPreview+
      "<div class='form-field full checkbox-field'><label><input type='checkbox' name='savePreset' value='yes'> Save this meal as a quick preset</label></div><div class='form-field full'><span class='form-hint'>Values are per serving. Quantity multiplies macros and micronutrients. Estimates vary by recipe and portion size.</span></div></div>"+
      "<div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save food entry</button></div></form>";
  }
  function addMeal(form) {
    const v=formValues(form),q=Math.max(0.1,num(v.quantity)||1),p=num(v.protein)*q,c=num(v.carbs)*q,f=num(v.fat)*q;
    const calories=v.calories===""?(p*4+c*4+f*9):num(v.calories)*q;
    const micronutrients=["fiber","sugar","calcium","iron","potassium","vitaminA","vitaminC","vitaminD","vitaminB12"].reduce((out,key)=>{out[key]=round(num(v[key])*q);return out;},{});
    const item={id:makeId(),foodId:form.dataset.foodId||"",date:v.date||dateKey(),time:v.time,name:v.name.trim(),category:v.category,calories:round(calories),protein:round(p),carbs:round(c),fat:round(f),...micronutrients};
    state.meals.push(item);
    if(form.dataset.plannedId)state.plannedMeals=state.plannedMeals.filter(p=>p.id!==form.dataset.plannedId);
    if(v.savePreset==="yes"&&!state.savedMeals.some(x=>x.name.toLowerCase()===item.name.toLowerCase())){
      state.savedMeals.push({id:makeId(),foodId:item.foodId,name:item.name,category:item.category,calories:item.calories,protein:item.protein,carbs:item.carbs,fat:item.fat,...micronutrients});
    }
    saveState();closeModal();render();toast("Food entry saved.");
  }
  function customFoodForm() {
    return "<form id='custom-food-form'><div class='form-grid'><div class='form-field full'><label>Food name</label><input name='name' required maxlength='60' placeholder='e.g. Homemade poha'></div>"+
      "<div class='form-field'><label>Serving description</label><input name='serving' value='1 serving' maxlength='30'></div>"+["calories","protein","carbs","fat"].map(k=>"<div class='form-field'><label>"+({calories:"Calories (kcal)",protein:"Protein (g)",carbs:"Carbs (g)",fat:"Fat (g)"}[k])+"</label><input name='"+k+"' type='number' min='0' step='0.1' required></div>").join("")+"</div><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save food</button></div></form>";
  }
  function planMealForm() {
    return "<form id='plan-meal-form'><div class='form-grid'><div class='form-field full'><label>Meal name</label><input name='name' required maxlength='60' placeholder='e.g. Dal, rice and curd'></div><div class='form-field'><label>Date</label><input name='date' type='date' min='"+dateKey()+"' value='"+dateKey()+"' required></div><div class='form-field'><label>Time</label><input name='time' type='time' value='19:00'></div><div class='form-field full'><label>Meal type</label><select name='category'><option>Breakfast</option><option>Lunch</option><option>Snack</option><option>Dinner</option></select></div><div class='form-field'><label>Calories (optional)</label><input name='calories' type='number' min='0' step='1' placeholder='kcal'></div><div class='form-field'><label>Protein (g)</label><input name='protein' type='number' min='0' step='0.1' placeholder='Optional'></div><div class='form-field'><label>Carbs (g)</label><input name='carbs' type='number' min='0' step='0.1' placeholder='Optional'></div><div class='form-field'><label>Fat (g)</label><input name='fat' type='number' min='0' step='0.1' placeholder='Optional'></div></div><p class='small-note'>Macros are optional. Add estimates to see how a planned meal fits your targets before logging it.</p><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Add to plan</button></div></form>";
  }
  function addCustomFood(form) {
    const v=formValues(form),food={id:makeId(),name:v.name.trim(),serving:v.serving||"1 serving",calories:num(v.calories),protein:num(v.protein),carbs:num(v.carbs),fat:num(v.fat)};
    state.customFoods.push(food);saveState();closeModal();render();toast("Custom food added to your library.");
  }

  function workoutForm(workout=null) {
    const exercises=workout?(workout.exercises||[]):[];
    const rows=exercises.length?exercises.map(exerciseRow).join(""):exerciseRow();
    const focuses=["Chest","Back","Shoulders","Biceps","Triceps","Legs","Core","Full body","Cardio","Other"];
    return "<form id='workout-form' data-editing='"+safe(workout?workout.id:"")+"'><div class='form-grid'><div class='form-field'><label for='workout-name'>Session name</label><input id='workout-name' name='name' required maxlength='60' placeholder='e.g. Chest day' value='"+safe(workout?workout.name:"")+"'></div>"+
      "<div class='form-field'><label for='workout-muscle'>Focus</label><select id='workout-muscle' name='muscle'>"+focuses.map(n=>"<option "+(workout&&workout.muscle===n?"selected":"")+">"+n+"</option>").join("")+"</select></div>"+
      "<div class='form-field'><label for='workout-duration'>Duration (minutes)</label><input id='workout-duration' name='duration' type='number' min='0' max='600' value='"+safe(workout?workout.duration:60)+"'></div>"+
      "<div class='form-field'><label for='workout-date'>Date</label><input id='workout-date' name='date' type='date' value='"+safe(workout?workout.date:dateKey())+"' required></div></div>"+
      "<div class='section-title'>Exercises and working sets</div><div class='exercise-builder' id='exercise-builder'>"+rows+"</div><button type='button' class='btn btn-secondary btn-small' style='margin-top:12px' data-action='add-exercise'>＋ Add exercise</button>"+
      "<div class='form-field' style='margin-top:14px'><label for='workout-notes'>Session notes</label><textarea id='workout-notes' name='notes' rows='2' maxlength='500' placeholder='How did the session feel?'>"+safe(workout?workout.notes:"")+"</textarea></div>"+
      "<div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>"+(workout?"Update workout":"Save workout")+"</button></div></form>";
  }
  function addWorkout(form) {
    const values=formValues(form),editing=form.dataset.editing||"";
    const exercises=$$(".exercise-entry",$("#exercise-builder")).map(row=>{
      const details=$$(".set-entry",row).map(set=>({reps:num($("input[name=setReps]",set).value),weight:num($("input[name=setWeight]",set).value),rpe:num($("input[name=setRpe]",set).value)||0}));
      return {name:$("input[name=exerciseName]",row).value.trim(),sets:details.length,reps:details.map(item=>item.reps).join(" / "),load:details.length?details[details.length-1].weight:0,setDetails:details};
    }).filter(item=>item.name&&item.sets);
    if(!exercises.length){toast("Add at least one exercise with a working set.");return;}
    const planWeek=form.dataset.planWeek,planDay=form.dataset.planDay;
    const workout={id:editing||makeId(),createdAt:editing?(state.workouts.find(item=>item.id===editing)?.createdAt||new Date().toISOString()):new Date().toISOString(),date:values.date||dateKey(),name:values.name.trim(),muscle:values.muscle,duration:num(values.duration),notes:values.notes.trim(),exercises};
    if(planDay&&planWeek!==""){workout.plannerWeekIndex=num(planWeek);workout.plannerDayId=planDay;}
    const index=state.workouts.findIndex(item=>item.id===editing);
    if(index>=0)state.workouts[index]=workout;else state.workouts.push(workout);
    if(planDay&&planWeek!==""&&state.workoutPlanner.activePlan)markPlannerDayComplete(num(planWeek),planDay,workout.id);
    saveState();closeModal();render();toast(index>=0?"Workout updated.":planDay?"Workout saved and planner updated. Nice work.":"Workout saved. Nice work.");
  }
  function addWeight(form) {
    const v=formValues(form);state.weighIns.push({id:makeId(),date:v.date,weight:num(v.weight),note:v.note.trim()});state.profile.currentWeight=v.weight;
    saveState();closeModal();render();toast("Weigh-in saved.");
  }
  function measurementsForm() {
    return "<form id='measurements-form'><div class='form-grid'><div class='form-field'><label>Date</label><input name='date' type='date' value='"+dateKey()+"' required></div>"+[["waist","Waist (cm)"],["chest","Chest (cm)"],["arms","Arms (cm)"],["thigh","Thigh (cm)"]].map(([k,l])=>"<div class='form-field'><label>"+l+"</label><input name='"+k+"' type='number' min='0' max='250' step='0.1' placeholder='Optional'></div>").join("")+"<div class='form-field full'><label>Note</label><input name='note' maxlength='100' placeholder='e.g. Morning check-in'></div></div><p class='small-note'>Enter measurements under consistent conditions. Leave any field blank if you did not measure it.</p><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save measurements</button></div></form>";
  }

  function reminderForm() {
    const now=new Date(),time=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    return "<form id='reminder-form'><div class='form-grid'><div class='form-field full'><label>Reminder name</label><input name='title' required maxlength='60' placeholder='e.g. Morning workout'></div><div class='form-field'><label>Category</label><select name='category'><option>Water</option><option>Meal</option><option>Workout</option><option>Supplements</option><option>Other</option></select></div><div class='form-field'><label>Time</label><input name='time' type='time' required value='"+time+"'></div><div class='form-field'><label>Repeat</label><select id='reminder-frequency' name='frequency'><option value='daily'>Every day</option><option value='weekdays'>Weekdays</option><option value='once'>Only once</option></select></div><div class='form-field' id='reminder-date-wrap' hidden><label>Date</label><input id='reminder-date' name='date' type='date' min='"+dateKey()+"' value='"+dateKey()+"'></div></div><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save reminder</button></div></form>";
  }
  function addReminder(form) {
    const v=formValues(form);
    if(v.frequency==="once"&&!v.date){toast("Choose a date.");return;}
    state.reminders.push({id:makeId(),title:v.title.trim(),category:v.category,time:v.time,frequency:v.frequency,date:v.frequency==="once"?v.date:"",enabled:true,lastFired:""});
    saveState();closeModal();render();toast("Reminder saved.");
  }
  async function enableNotifications() {
    if(!("Notification" in window)){toast("This browser does not support notifications.");return;}
    try{const result=await Notification.requestPermission();render();toast(result==="granted"?"Notifications enabled.":"Notification permission was not granted.");}catch(e){toast("Could not request notification permission.");}
  }
  function checkReminders() {
    if(!("Notification" in window)||Notification.permission!=="granted")return;
    const now=new Date(),today=dateKey(now),hm=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    let changed=false;
    state.reminders.forEach(r=>{
      if(!r.enabled||r.lastFired===today+" "+r.time)return;
      if(r.frequency==="once"&&r.date!==today)return;
      if(r.frequency==="weekdays"&&(now.getDay()===0||now.getDay()===6))return;
      if(r.time!==hm)return;
      r.lastFired=today+" "+r.time;if(r.frequency==="once")r.enabled=false;changed=true;
      const title="FitCheck · "+r.title,options={body:r.category+" reminder",icon:"./icon.svg",tag:"fitcheck-"+r.id};
      if("serviceWorker" in navigator)navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,options)).catch(()=>new Notification(title,options));
      else new Notification(title,options);
    });
    if(changed){saveState();if(currentPage==="reminders")render();}
  }

  function weightForm() {
    return "<form id='weight-form'><div class='form-grid'><div class='form-field'><label>Weight ("+safe(state.profile.unit)+")</label><input name='weight' type='number' min='1' max='500' step='0.1' required placeholder='e.g. 66.0'></div><div class='form-field'><label>Date</label><input name='date' type='date' required value='"+dateKey()+"'></div><div class='form-field full'><label>Note</label><input name='note' maxlength='100' placeholder='e.g. Morning, before breakfast'></div></div><div class='modal-actions'><button type='button' class='btn btn-ghost' data-action='close-modal'>Cancel</button><button class='btn btn-primary' type='submit'>Save weigh-in</button></div></form>";
  }
  function saveProfile(form) {const v=formValues(form);state.profile={...state.profile,name:v.name.trim(),height:v.height,currentWeight:v.currentWeight,unit:v.unit,goal:v.goal};const ok=saveState();render();if(ok)toast("Profile updated.");}
  function saveTargets(form) {const v=formValues(form);Object.keys(state.targets).forEach(k=>state.targets[k]=Math.max(0,num(v[k])));saveState();render();toast("Targets updated.");}
  function exportData() {
    const exportedAt=new Date().toISOString();
    const backup={
      app:"FitCheck",
      version:3,
      schemaVersion:3,
      exportedAt,
      records:{
        meals:state.meals.length,
        workouts:state.workouts.length,
        weighIns:state.weighIns.length,
        progressPhotos:state.progressPhotos.length
      },
      data:state
    };
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="fitcheck-backup-"+dateKey()+".json";
    document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    const backupAt=Date.now();
    try{localStorage.setItem("fitcheck-last-backup",String(backupAt));}catch(_){}
    const backupNode=$("#backup-last-exported");
    if(backupNode)backupNode.textContent="Last backup exported: "+new Date(backupAt).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
    toast("Backup exported. Keep the JSON file somewhere private.");
  }
  function importData(file) {
    if(!file)return;
    if(file.size>50*1024*1024){toast("Backup file is too large. Choose a file under 50 MB.");return;}
    if(!confirm("Restore this FitCheck backup? It will replace the records currently saved in this browser. Export your current data first if you may need it."))return;
    const reader=new FileReader();
    reader.onload=()=>{
      const previousState=clone(state);
      try{
        const parsed=JSON.parse(reader.result);
        if(parsed.app&&parsed.app!=="FitCheck")throw new Error("Not a FitCheck backup");
        if(Number(parsed.schemaVersion||parsed.version||0)>3)throw new Error("Backup was created by a newer app version");
        const d=parsed.data||parsed;
        const listKeys=["meals","workouts","weighIns","reminders","routines","savedMeals","customFoods","plannedMeals","measurements","progressPhotos"];
        const objectKeys=["profile","targets","waterByDate","habitChecks"];
        if(!d||!Array.isArray(d.meals)||!Array.isArray(d.workouts))throw new Error("Missing core records");
        for(const key of listKeys)if(d[key]!==undefined&&!Array.isArray(d[key]))throw new Error("Invalid "+key+" collection");
        for(const key of objectKeys)if(d[key]!==undefined&&(!d[key]||typeof d[key]!=="object"||Array.isArray(d[key])))throw new Error("Invalid "+key+" data");
        state={
          ...clone(STARTER),
          ...d,
          workoutPlanner:normaliseWorkoutPlanner(d.workoutPlanner),
          profile:{...STARTER.profile,...(d.profile||{})},
          targets:{...STARTER.targets,...(d.targets||{})},
          meals:Array.isArray(d.meals)?d.meals:[],
          workouts:normaliseWorkoutHistory(d.workouts),
          activeWorkout:normaliseActiveWorkout(d.activeWorkout),
          weighIns:Array.isArray(d.weighIns)?d.weighIns:[],
          waterByDate:d.waterByDate||{},
          reminders:Array.isArray(d.reminders)?d.reminders:[],
          routines:Array.isArray(d.routines)?d.routines:[],
          savedMeals:Array.isArray(d.savedMeals)?d.savedMeals:[],
          customFoods:Array.isArray(d.customFoods)?d.customFoods:[],
          plannedMeals:Array.isArray(d.plannedMeals)?d.plannedMeals:[],
          measurements:Array.isArray(d.measurements)?d.measurements:[],
          progressPhotos:Array.isArray(d.progressPhotos)?d.progressPhotos:[],
          habitChecks:d.habitChecks||{},
          theme:normalizeTheme(d.theme)
        };
        if(!saveState())throw new Error("Could not save restored data to browser storage");
        render();
        toast("Backup restored. Your cloud sync queue has been updated.");
      }catch(error){
        state=previousState;
        console.error("FitCheck backup restore failed:",error);
        toast(error.message==="Could not save restored data to browser storage"
          ?"Restore could not be saved. Your previous local data is still loaded."
          :"That file is not a valid FitCheck backup.");
      }
    };
    reader.onerror=()=>toast("Could not read that backup file. Try selecting it again.");
    reader.readAsText(file);
  }

  function openFood(id) {const food=foodItem(id);if(food)openModal("Add "+food.name,mealForm(food),"FOOD LIBRARY");}
  function useSavedMeal(id) {
    const p=state.savedMeals.find(x=>x.id===id);if(!p)return;
    state.meals.push({id:makeId(),foodId:p.foodId||"",date:dateKey(),time:"",name:p.name,category:p.category||"Snack",calories:p.calories,protein:p.protein,carbs:p.carbs,fat:p.fat,fiber:num(p.fiber),sugar:num(p.sugar),calcium:num(p.calcium),iron:num(p.iron),potassium:num(p.potassium),vitaminA:num(p.vitaminA),vitaminC:num(p.vitaminC),vitaminD:num(p.vitaminD),vitaminB12:num(p.vitaminB12)});
    saveState();render();toast(p.name+" added to today's diary.");
  }
  function saveCustomFood(form) {const v=formValues(form);state.customFoods.push({id:makeId(),name:v.name.trim(),serving:v.serving||"1 serving",calories:num(v.calories),protein:num(v.protein),carbs:num(v.carbs),fat:num(v.fat)});saveState();closeModal();render();toast("Custom food saved.");}
  function createPlannerMeal(category,name,time,components,date=dateKey()) {
    const foods=FOOD_LIBRARY.concat(state.customFoods);
    const ingredients=components.map(component=>{
      const food=foods.find(item=>String(item.id)===component.id);
      if(!food)throw new Error("Missing food reference: "+component.id);
      return {name:food.name,serving:food.serving,quantity:component.quantity,foodId:food.id};
    });
    const totals=ingredients.reduce((sum,ingredient)=>{
      const food=foods.find(item=>String(item.id)===ingredient.foodId),quantity=num(ingredient.quantity);
      ["calories","protein","carbs","fat","fiber","sugar","calcium","iron","potassium","vitaminA","vitaminC","vitaminD","vitaminB12"].forEach(key=>sum[key]=(sum[key]||0)+num(food[key])*quantity);
      return sum;
    },{});
    return {id:makeId(),name,date,time,category,...Object.fromEntries(Object.entries(totals).map(([key,value])=>[key,round(value)])),ingredients,generatedBy:"fitcheck-indian-plan"};
  }
  function generateIndianMealPlan() {
    const style=$("#meal-plan-style")?.value||"eggitarian",budget=$("#meal-plan-budget")?.value||"budget",today=dateKey();
    const snack=budget==="budget"
      ? [{id:"banana",quantity:1},{id:"roasted-chana",quantity:1},{id:"milk",quantity:1}]
      : [{id:"banana",quantity:1},{id:"greek-yogurt",quantity:1},{id:"milk",quantity:1}];
    const breakfast=[{id:"moong-chilla",quantity:style==="vegetarian"?1.5:1},{id:"curd",quantity:0.5}];
    if(style==="eggitarian")breakfast.push({id:"boiled-egg",quantity:2});
    const lunch=[{id:"rice",quantity:1},{id:"masoor-dal",quantity:1.5},{id:"mixed-veg",quantity:1},{id:"curd",quantity:0.5}];
    const dinner=[{id:"roti",quantity:2},{id:"soya-chunks",quantity:1.5},{id:"mixed-veg",quantity:1}];
    if(style==="vegetarian"&&budget==="balanced")dinner.push({id:"lowfat-paneer",quantity:0.5});
    const plan=[
      createPlannerMeal("Breakfast",style==="eggitarian"?"Moong chilla, curd & eggs":"Moong chilla & curd","08:30",breakfast,today),
      createPlannerMeal("Lunch","Rice, masoor dal, sabzi & curd","13:30",lunch,today),
      createPlannerMeal("Snack",budget==="budget"?"Banana, roasted chana & milk":"Banana, Greek yogurt & milk","17:00",snack,today),
      createPlannerMeal("Dinner",style==="vegetarian"&&budget==="balanced"?"Roti, soya, paneer & sabzi":"Roti, soya chunks & sabzi","20:30",dinner,today)
    ];
    state.plannedMeals=state.plannedMeals.filter(item=>!(item.date===today&&item.generatedBy==="fitcheck-indian-plan")).concat(plan);
    saveState();render();toast("Today's Indian meal plan is ready. Review each meal and log it when eaten.");
  }
  function savePlannedMeal(form) {
    const values=formValues(form);
    state.plannedMeals.push({id:makeId(),name:values.name.trim(),date:values.date,time:values.time,category:values.category,calories:num(values.calories),protein:num(values.protein),carbs:num(values.carbs),fat:num(values.fat)});
    saveState();closeModal();render();toast("Meal added to your planner.");
  }
  function saveMeasurements(form) {
    const v=formValues(form),item={id:makeId(),date:v.date,note:v.note.trim(),waist:num(v.waist)||null,chest:num(v.chest)||null,arms:num(v.arms)||null,thigh:num(v.thigh)||null};
    if(!item.waist&&!item.chest&&!item.arms&&!item.thigh){toast("Enter at least one measurement.");return;}
    state.measurements.push(item);saveState();closeModal();render();toast("Body measurements saved.");
  }

  function isCompactNavigation() {
    return window.matchMedia("(max-width: 720px), (orientation: landscape) and (max-height: 560px) and (max-width: 1100px)").matches;
  }

  function setSidebarOpen(open) {
    const sidebar = $("#sidebar");
    const scrim = $("#sidebar-scrim");
    const toggle = $("#menu-toggle");
    const shouldOpen = Boolean(open) && isCompactNavigation();
    sidebar.classList.toggle("open", shouldOpen);
    document.body.classList.toggle("sidebar-open", shouldOpen);
    if (scrim) scrim.hidden = !shouldOpen;
    if (toggle) {
      toggle.setAttribute("aria-expanded", String(shouldOpen));
      toggle.setAttribute("aria-label", shouldOpen ? "Close workspace" : "Open workspace");
      toggle.innerHTML = shouldOpen ? "×" : "☰";
    }
  }

  document.addEventListener("click",event=>{
    try {
    const clickTarget=event.target&&event.target.nodeType===1?event.target:event.target?.parentElement;
    const page=clickTarget?.closest?.("a[data-page],button[data-page]");
    if(page){
      const destination=page.dataset.page;
      if(["dashboard","workouts","nutrition","progress","habits","reminders","settings","ai"].includes(destination)){
        event.preventDefault();
        currentPage=destination;
        render();
        setSidebarOpen(false);
        window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
      }
      return;
    }
    const button=clickTarget?.closest?.("[data-action]");
    if(!button)return;
    const action=button.dataset.action,id=button.dataset.id;
    if(action==="add-meal")openModal("Log a meal",mealForm());
    if(action==="add-food")openFood(id);
    if(action==="add-custom-food")openModal("Add custom food",customFoodForm(),"YOUR FOOD LIBRARY");
    if(action==="add-workout")openModal("Log a workout",workoutForm());
    if(action==="save-workout-planner-settings")saveWorkoutPlannerPreferences();
    if(action==="generate-workout-plan"){event.preventDefault();generateWorkoutPlan();return;}
    if(action==="select-planner-week"){plannerWeekIndex=num(button.dataset.weekIndex);render();}
    if(action==="planner-week-prev"){plannerWeekIndex=Math.max(0,plannerWeekIndex-1);render();}
    if(action==="planner-week-next"){plannerWeekIndex=Math.min(7,plannerWeekIndex+1);render();}
    if(action==="replace-planner-exercise")openPlannerExerciseReplacement(num(button.dataset.weekIndex),button.dataset.dayId,button.dataset.exerciseId);
    if(action==="choose-planner-replacement")choosePlannerReplacement(button);
    if(action==="mark-planner-equipment-unavailable")markPlannerEquipmentUnavailable(button.dataset.equipment);
    if(action==="start-planned-workout")startPlannedWorkout(num(button.dataset.weekIndex),button.dataset.dayId);
    if(action==="reschedule-missed-workouts")rescheduleMissedWorkouts();
    if(action==="start-last-live"){const last=state.workouts.slice().sort((a,b)=>(b.createdAt||b.date||"").localeCompare(a.createdAt||a.date||""))[0];if(last)startLiveWorkout({...last,id:"",date:dateKey(),createdAt:""});}
    if(action==="toggle-live-set")toggleLiveSet(num(button.dataset.exerciseIndex),num(button.dataset.setIndex));
    if(action==="finish-live-workout")finishLiveWorkout();
    if(action==="discard-live-workout")discardLiveWorkout();
    if(action==="add-live-exercise"){if(state.activeWorkout){state.activeWorkout.exercises.push({name:"New exercise",sets:[{reps:12,weight:0,rpe:0,done:false}]});saveState();render();}}
    if(action==="remove-live-exercise"){if(state.activeWorkout&&state.activeWorkout.exercises.length>1){state.activeWorkout.exercises.splice(num(button.dataset.exerciseIndex),1);saveState();render();}else toast("Keep at least one exercise in your session.");}
    if(action==="add-live-set"){const exercise=state.activeWorkout?.exercises[num(button.dataset.exerciseIndex)];if(exercise){const previous=exercise.sets[exercise.sets.length-1]||{reps:12,weight:0};exercise.sets.push({reps:previous.reps,weight:previous.weight,rpe:0,done:false});saveState();render();}}
    if(action==="toggle-food-favorite"){const foods=state.favoriteFoods||(state.favoriteFoods=[]);const index=foods.indexOf(id);if(index>=0)foods.splice(index,1);else foods.unshift(id);saveState();render();toast(index>=0?"Removed from favourites.":"Added to favourites.");}
    if(action==="skip-planned-workout")skipPlannedWorkout(num(button.dataset.weekIndex),button.dataset.dayId);
    if(action==="start-quick-workout")openModal("Start a workout",workoutForm({id:"",name:"Training session",muscle:"Full body",date:dateKey(),duration:45,notes:"",exercises:[]}),"SMART WORKOUT MODE");
    if(action==="repeat-last-workout"){const last=state.workouts.slice().sort((a,b)=>(b.createdAt||b.date||"").localeCompare(a.createdAt||a.date||""))[0];if(last)openModal("Repeat "+last.name,workoutForm({...last,id:"",date:dateKey(),createdAt:""}),"SMART WORKOUT MODE");else toast("Log a workout first.");}
    if(action==="add-weight")openModal("Add weigh-in",weightForm(),"PROGRESS CHECK-IN");
    if(action==="add-measurements")openModal("Body measurements",measurementsForm(),"PROGRESS CHECK-IN");
    if(action==="add-progress-photo")openModal("Add progress photo",progressPhotoForm(),"PRIVATE PROGRESS CHECK-IN");
    if(action==="add-reminder")openModal("Create a reminder",reminderForm(),"BUILD YOUR ROUTINE");
    if(action==="enable-notifications")enableNotifications();
    if(action==="plan-meal")openModal("Plan a meal",planMealForm(),"MEAL PLANNER");
    if(action==="generate-indian-plan")generateIndianMealPlan();
    if(action==="plan-saved-meal"){const saved=state.savedMeals.find(x=>x.id===id);if(saved){state.plannedMeals.push({...saved,id:makeId(),date:dateKey(),time:"19:00"});saveState();render();toast(saved.name+" added to your plan.");}}
    if(action==="log-planned-meal"){const planned=state.plannedMeals.find(x=>x.id===id);if(planned){openModal("Log planned meal",mealForm(planned),"MEAL PLANNER");const form=$("#meal-form");if(form)form.dataset.plannedId=id;}}
    if(action==="toggle-habit"){state.habitChecks=state.habitChecks||{};state.habitChecks[dateKey()]={...(state.habitChecks[dateKey()]||{}),[id]:!state.habitChecks[dateKey()]?.[id]};saveState();render();toast(state.habitChecks[dateKey()][id]?"Habit checked off.":"Habit check-in removed.");}
    if(action==="close-modal")closeModal();
    if(action==="add-exercise")$("#exercise-builder").insertAdjacentHTML("beforeend",exerciseRow());
    if(action==="remove-exercise"){const rows=$$(".exercise-entry",$("#exercise-builder"));if(rows.length>1)button.closest(".exercise-entry").remove();else toast("Keep at least one exercise.");}
    if(action==="add-set"){const row=button.closest(".exercise-entry"),list=$(".set-entry-list",row),index=$$(".set-entry",list).length;list.insertAdjacentHTML("beforeend",setRow(index,{reps:12,weight:0}));}
    if(action==="remove-set"){const list=button.closest(".set-entry-list");if($$(".set-entry",list).length>1)button.closest(".set-entry").remove();else toast("Each exercise needs at least one set.");}
    if(action==="edit-workout"){const w=state.workouts.find(x=>x.id===id);if(w)openModal("Edit workout",workoutForm(w),"UPDATE YOUR SESSION");}
    if(action==="delete-workout"){state.workouts=state.workouts.filter(x=>x.id!==id);const plan=state.workoutPlanner.activePlan;if(plan)plan.weeks.forEach(week=>week.days.forEach(day=>{if(day.completedWorkoutId===id){day.status="planned";day.completedWorkoutId="";}}));saveState();render();toast("Workout removed.");}
    if(action==="delete-meal"){state.meals=state.meals.filter(x=>x.id!==id);saveState();render();toast("Meal removed.");}
    if(action==="delete-weight"){state.weighIns=state.weighIns.filter(x=>x.id!==id);saveState();render();toast("Weigh-in removed.");}
    if(action==="delete-measurement"){state.measurements=state.measurements.filter(x=>x.id!==id);saveState();render();toast("Measurement removed.");}
    if(action==="delete-progress-photo"){state.progressPhotos=state.progressPhotos.filter(x=>x.id!==id);saveState();render();toast("Progress photo removed.");}
    if(action==="use-saved-meal")useSavedMeal(id);
    if(action==="delete-saved-meal"){state.savedMeals=state.savedMeals.filter(x=>x.id!==id);saveState();render();toast("Saved meal removed.");}
    if(action==="delete-planned-meal"){state.plannedMeals=state.plannedMeals.filter(x=>x.id!==id);saveState();render();}
    if(action==="toggle-reminder"){const r=state.reminders.find(x=>x.id===id);if(r){r.enabled=!r.enabled;saveState();render();toast(r.enabled?"Reminder resumed.":"Reminder paused.");}}
    if(action==="delete-reminder"){state.reminders=state.reminders.filter(x=>x.id!==id);saveState();render();toast("Reminder deleted.");}
    if(action==="add-water"){const key=dateKey();state.waterByDate[key]=num(state.waterByDate[key])+num(button.dataset.ml);saveState();render();toast(button.dataset.ml+" ml water added.");}
    if(action==="remove-water"){const key=dateKey();state.waterByDate[key]=Math.max(0,num(state.waterByDate[key])-num(button.dataset.ml));saveState();render();toast("Water entry reduced by "+button.dataset.ml+" ml.");}
    if(action==="clear-water"){if(confirm("Remove all water entries for today?")){delete state.waterByDate[dateKey()];saveState();render();toast("Today's water entries cleared.");}}
    if(action==="calendar-prev"){calendarOffset--;render();}
    if(action==="calendar-next"){calendarOffset++;render();}
    if(action==="rest-preset"){restPreset=num(button.dataset.seconds);restRemaining=restPreset;stopRestTimer();updateRestTimer();}
    if(action==="rest-start")startRestTimer();
    if(action==="rest-reset"){stopRestTimer();restRemaining=restPreset;updateRestTimer();}
    if(action==="set-theme"){state.theme=normalizeTheme(button.dataset.theme);saveState();render();toast(themeOption(state.theme).name+" theme enabled.");}
    if(action==="toggle-theme")cycleTheme();
    if(action==="toggle-workout-history"){workoutHistoryShowAll=!workoutHistoryShowAll;render();}
    if(action==="toggle-workout-insights"){workoutInsightsOpen=!workoutInsightsOpen;render();}
    if(action==="reload-app")window.location.reload();
    if(action==="export-data")exportData();
    if(action==="import-data")$("#import-file").click();
    if(action==="clear-data"&&confirm("Clear all FitCheck records from this browser? Export a backup first if you may need these records.")){state=clone(STARTER);saveState();render();toast("Local FitCheck data cleared.");}
  
    } catch(error) {
      const failedAction=event.target?.closest?.("[data-action]")?.dataset?.action||"that action";
      console.error("FitCheck click action failed:",failedAction,error);
      const reason=String(error&&error.message||"Please try again.").replace(/\s+/g," ").slice(0,120);
      toast("Couldn't complete "+String(failedAction).replace(/-/g," ")+". "+reason);
    }
});

  document.addEventListener("input",event=>{
    if(event.target.id==="food-search")applyFoodFilters();
  });

  document.addEventListener("submit",event=>{
    try {
    const id=event.target.id;
    if(id==="meal-form"){event.preventDefault();addMeal(event.target);}
    if(id==="workout-form"){event.preventDefault();addWorkout(event.target);}
    if(id==="weight-form"){event.preventDefault();addWeight(event.target);}
    if(id==="measurements-form"){event.preventDefault();saveMeasurements(event.target);}
    if(id==="progress-photo-form"){event.preventDefault();saveProgressPhoto(event.target);}
    if(id==="reminder-form"){event.preventDefault();addReminder(event.target);}
    if(id==="custom-food-form"){event.preventDefault();saveCustomFood(event.target);}
    if(id==="plan-meal-form"){event.preventDefault();savePlannedMeal(event.target);}
    if(id==="profile-form"){event.preventDefault();saveProfile(event.target);}
    if(id==="targets-form"){event.preventDefault();saveTargets(event.target);}
  
    } catch(error) {
      console.error("FitCheck form submission failed:",event.target&&event.target.id,error);
      const reason=String(error&&error.message||"Please check the form and try again.").replace(/\s+/g," ").slice(0,120);
      toast("Couldn't save this form. "+reason);
    }
});

  document.addEventListener("change",event=>{
    try {
    if(event.target.id==="food-category-filter")applyFoodFilters();
    if(event.target.matches("[data-live-reps],[data-live-weight],[data-live-exercise-name]")){
      const exercise=state.activeWorkout?.exercises[num(event.target.dataset.exerciseIndex)];
      if(exercise&&event.target.hasAttribute("data-live-exercise-name")){
        const name=event.target.value.trim().slice(0,70);
        if(name)exercise.name=name;
      }else if(exercise){
        const set=exercise.sets[num(event.target.dataset.setIndex)];
        if(set){
          if(event.target.hasAttribute("data-live-reps"))set.reps=clamp(num(event.target.value),1,200);
          else set.weight=clamp(num(event.target.value),0,500);
        }
      }
      saveState();
    }
    if(event.target.id==="reminder-frequency"){
      const once=event.target.value==="once";$("#reminder-date-wrap").hidden=!once;$("#reminder-date").required=once;
    }
    if(event.target.id==="import-file"){importData(event.target.files&&event.target.files[0]);event.target.value="";}
  
    } catch(error) {
      console.error("FitCheck field change failed:",event.target&&event.target.id,error);
      toast("This setting couldn't be updated. Please try again.");
    }
});

  $("#modal-close").addEventListener("click",closeModal);
  $("#modal-backdrop").addEventListener("click",event=>{if(event.target.id==="modal-backdrop")closeModal();});
  $("#menu-toggle").addEventListener("click",()=>setSidebarOpen(!$("#sidebar").classList.contains("open")));
  $("#sidebar-close").addEventListener("click",()=>setSidebarOpen(false));
  $("#sidebar-scrim").addEventListener("click",()=>setSidebarOpen(false));
  window.addEventListener("resize",()=>{if(!isCompactNavigation())setSidebarOpen(false);});
  $("#theme-toggle").addEventListener("click",cycleTheme);
  document.addEventListener("keydown",event=>{
    const backdrop=$("#modal-backdrop");
    if(event.key==="Escape"){
      if(!backdrop.hidden)closeModal();
      if($("#sidebar").classList.contains("open"))setSidebarOpen(false);
      return;
    }
    if(event.key==="Tab"&&!backdrop.hidden){
      const modal=$(".modal",backdrop);
      const focusable=$("button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])",modal).filter(el=>el.offsetWidth||el.offsetHeight||el===document.activeElement);
      if(!focusable.length){event.preventDefault();modal.focus();return;}
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  });

  if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(registration=>registration.update().catch(()=>{})).catch(()=>{}));
  function safeAILogDate(value) {
    const key=String(value||"");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return dateKey();
    const parsed=new Date(key+"T12:00:00");
    return Number.isNaN(parsed.getTime())||dateKey(parsed)!==key?dateKey():key;
  }
  function addAIEntries(actions) {
    const beforeState={meals:clone(state.meals),workouts:clone(state.workouts),waterByDate:clone(state.waterByDate)};
    const result={meals:0,waterMl:0,waterEntries:0,workoutSessions:0,exercises:0,unmeasuredExercises:0,skipped:0,canUndo:false};
    if(!Array.isArray(actions))return result;
    let changed=false;
    const touchedWorkouts=new Set();
    const now=new Date();
    const nowTime=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    const validCategories=["Breakfast","Lunch","Snack","Dinner"];
    const validMuscles=["Chest","Back","Shoulders","Biceps","Triceps","Legs","Core","Full body","Cardio","Other"];
    const microKeys=["fiber","sugar","calcium","iron","potassium","vitaminA","vitaminC","vitaminD","vitaminB12"];
    for(const action of actions.slice(0,12)){
      if(!action||typeof action!=="object"){result.skipped++;continue;}
      if(action.type==="meal"){
        const name=String(action.name||"").trim().slice(0,70);
        const values={};
        let valid=Boolean(name);
        for(const key of ["calories","protein","carbs","fat"]){
          const raw=action[key],value=Number(raw);
          if(raw===null||raw===undefined||raw===""||!Number.isFinite(value)||value<0){valid=false;break;}
          values[key]=round(value);
        }
        if(!valid||values.calories>15000||values.protein>1000||values.carbs>2000||values.fat>1000){result.skipped++;continue;}
        const category=validCategories.find(x=>x.toLowerCase()===String(action.category||"").toLowerCase())||"Snack";
        const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(String(action.time||""))?String(action.time):nowTime;
        const micros=microKeys.reduce((out,key)=>{
          const value=Number(action[key]);
          out[key]=Number.isFinite(value)&&value>=0?round(value):0;
          return out;
        },{});
        state.meals.push({id:makeId(),date:safeAILogDate(action.date),time,name,category,...values,...micros,source:"AI Coach"});
        result.meals++;
        changed=true;
        continue;
      }
      if(action.type==="water"){
        const ml=Number(action.ml);
        if(!Number.isFinite(ml)||ml<30||ml>10000){result.skipped++;continue;}
        const date=safeAILogDate(action.date);
        state.waterByDate[date]=round(num(state.waterByDate[date])+ml);
        result.waterMl+=ml;
        result.waterEntries++;
        changed=true;
        continue;
      }
      if(action.type==="workout"){
        const muscle=validMuscles.find(x=>x.toLowerCase()===String(action.muscle||"").toLowerCase());
        const exercisesIn=Array.isArray(action.exercises)?action.exercises.slice(0,20):[];
        const date=safeAILogDate(action.date);
        const name=String(action.name||((muscle||"Training")+" day")).trim().slice(0,60)||"Training session";
        if(!muscle){result.skipped++;continue;}
        let workout=state.workouts
          .filter(item=>item.date===date&&String(item.muscle||"").toLowerCase()===muscle.toLowerCase())
          .sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")))[0];
        if(!workout){
          workout={id:makeId(),createdAt:new Date().toISOString(),date,name,muscle,duration:0,notes:"",exercises:[]};
          state.workouts.push(workout);
        }else if(!workout.name){
          workout.name=name;
        }
        const duration=Number(action.duration);
        if(Number.isFinite(duration)&&duration>0&&duration<=600)workout.duration=Math.max(num(workout.duration),duration);
        const notes=String(action.notes||"").trim().slice(0,500);
        if(notes&&!String(workout.notes||"").includes(notes))workout.notes=[workout.notes,notes].filter(Boolean).join(" · ").slice(0,500);
        for(const entry of exercisesIn){
          const exerciseName=String(entry?.name||"").trim().slice(0,70);
          if(!exerciseName)continue;
          const rawSets=Array.isArray(entry.sets)?entry.sets.slice(0,20):[];
          const setDetails=rawSets.map(set=>({
            reps:Math.min(200,Math.max(0,num(set?.reps))),
            weight:Math.min(500,Math.max(0,num(set?.weight)))
          }));
          const performanceNotRecorded=rawSets.length===0;
          const existing=(workout.exercises||[]).find(x=>String(x.name||"").trim().toLowerCase()===exerciseName.toLowerCase());
          if(existing){
            if(!performanceNotRecorded){
              const oldSets=existing.performanceNotRecorded?[]:normaliseSets(existing);
              existing.setDetails=oldSets.concat(setDetails);
              existing.sets=existing.setDetails.length;
              existing.reps=existing.setDetails.map(x=>x.reps).join(" / ");
              existing.load=existing.setDetails[existing.setDetails.length-1]?.weight||0;
              existing.performanceNotRecorded=false;
            }
            continue;
          }
          const exercise={name:exerciseName,sets:setDetails.length,reps:setDetails.map(x=>x.reps).join(" / "),load:setDetails.length?setDetails[setDetails.length-1].weight:0,setDetails,performanceNotRecorded};
          workout.exercises=workout.exercises||[];
          workout.exercises.push(exercise);
          result.exercises++;
          if(performanceNotRecorded)result.unmeasuredExercises++;
        }
        touchedWorkouts.add(workout.id);
        changed=true;
        continue;
      }
      result.skipped++;
    }
    if(changed){
      const saved=saveState();
      if(!saved){
        state.meals=beforeState.meals;state.workouts=beforeState.workouts;state.waterByDate=beforeState.waterByDate;
        result.skipped=actions.length;result.meals=0;result.waterMl=0;result.waterEntries=0;result.exercises=0;result.unmeasuredExercises=0;result.workoutSessions=0;result.saveFailed=true;
        lastAIUndo=null;return result;
      }
      lastAIUndo={before:beforeState,after:JSON.stringify({meals:state.meals,workouts:state.workouts,waterByDate:state.waterByDate})};
      result.canUndo=true;
      if(currentPage!=="ai")render();
      const parts=[];
      if(result.meals)parts.push(result.meals+" food/drink entr"+(result.meals===1?"y":"ies"));
      if(result.waterMl)parts.push(round(result.waterMl)+" ml water");
      if(touchedWorkouts.size)parts.push(touchedWorkouts.size+" workout session"+(touchedWorkouts.size===1?"":"s"));
      if(parts.length)toast("AI Coach saved "+parts.join(" · ")+".");
    }
    result.workoutSessions=touchedWorkouts.size;
    if(!changed)lastAIUndo=null;
    return result;
  }
  function undoLastAIEntries() {
    if(!lastAIUndo)return false;
    const currentLog=JSON.stringify({meals:state.meals,workouts:state.workouts,waterByDate:state.waterByDate});
    if(currentLog!==lastAIUndo.after){lastAIUndo=null;return false;}
    const snapshot=lastAIUndo.before;
    lastAIUndo=null;
    state.meals=clone(snapshot.meals);
    state.workouts=clone(snapshot.workouts);
    state.waterByDate=clone(snapshot.waterByDate);
    const saved=saveState();
    if(!saved)return false;
    if(currentPage!=="ai")render();
    toast("Last AI-saved update undone.");
    return true;
  }
  window.FitCheckBridge = {
    getState:()=>clone(state),
    getEmptyState:()=>clone(STARTER),
    addAIEntries:addAIEntries,
    undoLastAIEntries:undoLastAIEntries,
    applyCloudState:incoming=>{const data=incoming&&typeof incoming==="object"?incoming:{},p={...STARTER.profile,...(data.profile||{})};if(!String(p.height||"").trim())p.height=STARTER.profile.height;if(!String(p.currentWeight||"").trim())p.currentWeight=p.unit==="lb"?"145.5":STARTER.profile.currentWeight;state={...clone(STARTER),...data,profile:p,targets:{...STARTER.targets,...(data.targets||{})},workouts:normaliseWorkoutHistory(data.workouts),activeWorkout:normaliseActiveWorkout(data.activeWorkout),workoutPlanner:normaliseWorkoutPlanner(data.workoutPlanner),theme:normalizeTheme(data.theme)};localStorage.setItem(STORAGE_KEY,JSON.stringify(state));render();},
    notify:toast,
    openSettings:()=>{currentPage="settings";render();},
    previewAIEntries:actions=>{
      const validCategories=["Breakfast","Lunch","Snack","Dinner"];
      const validMuscles=["Chest","Back","Shoulders","Biceps","Triceps","Legs","Core","Full body","Cardio","Other"];
      const items=[];
      (Array.isArray(actions)?actions:[]).slice(0,12).forEach(action=>{
        if(!action||typeof action!=="object")return;
        if(action.type==="meal"){
          const name=String(action.name||"").trim(),values=[action.calories,action.protein,action.carbs,action.fat].map(Number);
          if(!name||name.length>70||!values.every(value=>Number.isFinite(value)&&value>=0)||values[0]>15000||values[1]>1000||values[2]>2000||values[3]>1000)return;
          items.push({type:"meal",name,category:validCategories.find(item=>item.toLowerCase()===String(action.category||"").toLowerCase())||"Snack",date:safeAILogDate(action.date),calories:round(values[0]),protein:round(values[1]),carbs:round(values[2]),fat:round(values[3])});
        }else if(action.type==="water"){
          const ml=Number(action.ml);if(Number.isFinite(ml)&&ml>=30&&ml<=10000)items.push({type:"water",ml:Math.round(ml),date:safeAILogDate(action.date)});
        }else if(action.type==="workout"){
          const muscle=validMuscles.find(item=>item.toLowerCase()===String(action.muscle||"").toLowerCase());
          const exercises=(Array.isArray(action.exercises)?action.exercises:[]).map(item=>({name:String(item?.name||"").trim(),sets:Array.isArray(item?.sets)?item.sets.length:0})).filter(item=>item.name);
          if(muscle&&exercises.length)items.push({type:"workout",name:String(action.name||muscle+" session").slice(0,60),muscle,date:safeAILogDate(action.date),exercises});
        }
      });
      return items;
    }
  };
  render();checkReminders();window.setInterval(checkReminders,15000);
  window.setInterval(()=>{const clock=$("#live-workout-clock");if(clock&&state.activeWorkout)clock.textContent=formatClock(Math.max(0,Math.floor((Date.now()-num(state.activeWorkout.startedAt))/1000)));},1000);
  window.setInterval(()=>{coachNoteIndex=(coachNoteIndex+1)%COACH_NOTES.length;const note=COACH_NOTES[coachNoteIndex];const title=$("#coach-note-title"),copy=$("#coach-note-text"),count=$("#coach-note-count");if(title&&copy){title.textContent=note.title;copy.textContent=note.text;if(count)count.textContent="NOTE "+String(coachNoteIndex+1).padStart(2,"0");}},5500);
})();