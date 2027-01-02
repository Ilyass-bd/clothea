// Texts of the search bar, side menu and advice chat. `texts` is about this business, `common` is the same on every site.
export const common = {
  fr: { clear: 'Effacer la recherche', results: 'Résultats : {n}', none: 'Aucun résultat pour « {q} ».', close: 'Fermer', notice: 'Réponses écrites par une IA : elle peut se tromper. N’écrivez pas d’informations personnelles.', you: 'Vous', ask: 'Votre question', send: 'Envoyer', waiting: 'Je cherche…', retry: 'Réessayer', restart: 'Nouvelle conversation', write: 'Nous écrire sur WhatsApp', done: 'Ajouté', busy: 'Beaucoup de questions en ce moment. Réessayez dans une minute.', down: 'Le conseil n’est pas disponible pour le moment. Réessayez plus tard ou écrivez-nous.' },
  en: { clear: 'Clear the search', results: 'Results: {n}', none: 'No results for “{q}”.', close: 'Close', notice: 'Answers are written by an AI: it can be wrong. Do not write personal details.', you: 'You', ask: 'Your question', send: 'Send', waiting: 'Looking…', retry: 'Try again', restart: 'New conversation', write: 'Write to us on WhatsApp', done: 'Added', busy: 'Many questions right now. Try again in a minute.', down: 'Advice is not available right now. Try again later or write to us.' },
  ar: { clear: 'مسح البحث', results: 'النتائج: {n}', none: 'لا توجد نتائج عن «{q}».', close: 'إغلاق', notice: 'الأجوبة يكتبها ذكاء اصطناعي وقد يخطئ. لا تكتب معلومات شخصية.', you: 'أنت', ask: 'سؤالك', send: 'إرسال', waiting: 'أبحث…', retry: 'إعادة المحاولة', restart: 'محادثة جديدة', write: 'راسلنا على واتساب', done: 'تمت الإضافة', busy: 'الأسئلة كثيرة الآن. أعد المحاولة بعد دقيقة.', down: 'النصائح غير متاحة الآن. أعد المحاولة لاحقا أو راسلنا.' },
}

export const texts = {
  fr: {
    menu: 'Menu', search: 'Chercher un article', searchHint: 'Robe, baskets, belgha…', noneTip: 'Essayez « robe » ou « baskets », ou demandez conseil.',
    button: 'Composer ma tenue', title: 'Conseil mode', start: 'Dites-nous l’occasion, pour qui, votre taille et votre budget.',
    ideas: ['Une tenue de soirée pour femme', 'Un cadeau pour un enfant à moins de 250 DH', 'Une tenue décontractée pour homme, taille L'],
    refused: '', pick: 'Choisir la taille', contact: 'Nous trouver',
  },
  en: {
    menu: 'Menu', search: 'Search for an item', searchHint: 'Dress, sneakers, belgha…', noneTip: 'Try “dress” or “sneakers”, or ask for advice.',
    button: 'Build my outfit', title: 'Style advice', start: 'Tell us the occasion, who it is for, your size and your budget.',
    ideas: ['An evening outfit for a woman', 'A gift for a child under 250 DH', 'A casual outfit for a man, size L'],
    refused: '', pick: 'Choose the size', contact: 'Find us',
  },
  ar: {
    menu: 'القائمة', search: 'ابحث عن منتج', searchHint: 'فستان، حذاء، بلغة…', noneTip: 'جرب «فستان» أو «حذاء»، أو اطلب نصيحة.',
    button: 'ساعدني في الاختيار', title: 'نصائح الأناقة', start: 'أخبرنا بالمناسبة ولمن اللباس والمقاس والميزانية.',
    ideas: ['إطلالة سهرة لامرأة', 'هدية لطفل بأقل من 250 درهم', 'لباس مريح لرجل، مقاس L'],
    refused: '', pick: 'اختر المقاس', contact: 'أين تجدوننا',
  },
}
