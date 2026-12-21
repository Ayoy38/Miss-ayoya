const badge=(id,label,titleAr,description)=>Object.freeze({label,titleAr,description,icon:'./wb-badge-'+id+'.png'});
export const BADGES=Object.freeze({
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
