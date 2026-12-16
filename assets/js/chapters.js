// The course map. x: 0 = no labels, 1 = labelled data. y: 0 = probability, 1 = distance.
// Add `url` and `sections` when a chapter is ready; the home page picks it up.
ML.families = {
  intro: { name: 'יסודות', color: 'var(--intro)' },
  rules: { name: 'כללים והיפותזות', color: 'var(--rules)' },
  prob: { name: 'הסתברות', color: 'var(--prob)' },
  dist: { name: 'מרחק וגאומטריה', color: 'var(--dist)' },
  clust: { name: 'Clustering', color: 'var(--clust)' }
};

ML.chapters = [
  { id: 'intro', short: 'מבוא', name: 'מבוא ללמידת מכונה', family: 'intro', x: .5, y: .5, desc: 'מהי למידה, איך בוחרים מודל, ולמה הצלחה על נתונים חדשים חשובה יותר משינון.', url: 'chapters/intro.html', sections: 8 },
  { id: 'version-space', short: 'Version Space', name: 'Classification ו-Version Space', family: 'rules', x: .88, y: .52, desc: 'איך לומדים כלל מדוגמאות, ומה יודעים כשכמה כללים עדיין מתאימים.', url: 'chapters/version-space.html', sections: 8 },
  { id: 'trees', short: 'עצי החלטה', name: 'Decision Trees', family: 'rules', x: .7, y: .36, desc: 'בניית עץ בעזרת Entropy ו-Gain, ו-Pruning נגד Overfitting.', url: 'chapters/trees.html', sections: 9 },
  { id: 'naive-bayes', short: 'Naive Bayes', name: 'Naive Bayes', family: 'prob', x: .85, y: .14, desc: 'סיווג לפי הסתברות, עם הנחת אי-תלות שמפשטת את החישוב.', url: 'chapters/naive-bayes.html', sections: 7 },
  { id: 'bayes-nets', short: 'רשתות בייס', name: 'Bayesian Networks', family: 'prob', x: .52, y: .13, desc: 'גרף שמתאר תלויות בין משתנים ומאפשר להסיק מראיות.', url: 'chapters/bayes-nets.html', sections: 8 },
  { id: 'kmeans', short: 'K-Means ו-HAC', name: 'Clustering: HAC ו-K-Means', family: 'clust', x: .27, y: .6, desc: 'חלוקה לקבוצות בלי תוויות, לפי מרחק או לפי מרכזים.', url: 'chapters/kmeans.html', sections: 6 },
  { id: 'dbscan', short: 'DBSCAN', name: 'מגבלות K-Means ו-DBSCAN', family: 'clust', x: .13, y: .86, desc: 'קבוצות לפי צפיפות, כולל זיהוי נקודות רעש.', url: 'chapters/dbscan.html', sections: 6 },
  { id: 'em', short: 'EM', name: 'Soft Clustering ו-EM', family: 'clust', x: .15, y: .22, desc: 'שיוך חלקי לכמה קבוצות, ועדכון הפרמטרים בכל איטרציה.', url: 'chapters/em.html', sections: 6 },
  { id: 'knn', short: 'kNN', name: 'Instance-Based Learning ו-kNN', family: 'dist', x: .58, y: .8, desc: 'סיווג לפי הדוגמאות הקרובות ביותר, וחיפוש מהיר שלהן.', url: 'chapters/knn.html', sections: 9 },
  { id: 'svm', short: 'SVM', name: 'Support Vector Machines', family: 'dist', x: .87, y: .84, desc: 'הפרדה עם ה-margin הגדול ביותר, ו-kernels לגבולות מעוקלים.', url: 'chapters/svm.html', sections: 8 }
];
