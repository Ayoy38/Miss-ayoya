const badge=(id,label,titleAr,description,ext='png')=>Object.freeze({label,titleAr,description,icon:'./wb-badge-'+id+'.'+ext});
const original=Object.freeze({
 'best-student':badge('best-student','Best Student','الطالب المتميز','Outstanding effort and a positive example.'),
 'perfect-hw':badge('perfect-hw','Perfect HW','واجب ممتاز','Careful, complete homework.'),
 'quiz-master':badge('quiz-master','Quiz Master','بطل الكويز','An excellent quiz or a great breakthrough.'),
 'helping-hand':badge('helping-hand','Helping Hand','إيد بتساعد','Helps a classmate learn or keep going.'),
 'super-scientist':badge('super-scientist','Super Scientist','عالم متميز','Asks thoughtful questions and investigates carefully.'),
 'attendance-star':badge('attendance-star','Attendance Star','نجم الالتزام','Consistent attendance and ready to learn.'),
 'class-leader':badge('class-leader','Class Leader','قائد الفصل','Takes responsibility and leads by example.'),
 'reading-hero':badge('reading-hero','Reading Hero','بطل القراءة','Reads with focus, understanding, and curiosity.'),
 'team-player':badge('team-player','Team Player','روح الفريق','Includes teammates and works well with others.'),
 'kindness-star':badge('kindness-star','Kindness Star','نجم اللطف','Does something thoughtful to make class better for others.')
});

export const ORIGINAL_BADGE_IDS=Object.freeze(Object.keys(original));
const extra=Object.freeze({
 'curiosity-champion':badge('curiosity-champion','Curiosity Champion','بطل الفضول','Asks curious questions and explores new ideas.','svg'),
 'creative-thinker':badge('creative-thinker','Creative Thinker','مفكر مبدع','Tries imaginative ideas and creative solutions.','svg'),
 'comeback-star':badge('comeback-star','Comeback Star','نجم التطور','Shows impressive progress, persistence or improvement.','svg'),
 'problem-solver':badge('problem-solver','Problem Solver','بطل حل المشكلات','Uses clues and clever reasoning to solve a challenge.','svg'),
 'responsibility-hero':badge('responsibility-hero','Responsibility Hero','بطل المسؤولية','Takes ownership and follows through on responsibilities.','svg'),
 'focus-master':badge('focus-master','Focus Master','بطل التركيز','Stays focused on learning and completes tasks thoughtfully.','svg')
});
export const EXTRA_BADGE_IDS=Object.freeze(Object.keys(extra));
export const BADGES=Object.freeze({...original,...extra});
