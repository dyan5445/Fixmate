// What a provider must meet before customers can book them
function unmet(user) {
  const p = user.profile;
  return [
    !/^[6-9]\d{9}$/.test(user.phone || '') && '10-digit mobile number',
    !user.city && 'City',
    p.experience < 2 && 'At least 2 years of experience',
    p.bio.length < 30 && 'Description of 30 characters or more',
    (!p.services.length || p.services.some((s) => s.price < 99 || s.price > 50000)) && 'At least one service, priced ₹99 to ₹50,000',
    p.days.length < 3 && 'Works 3 or more days a week',
    p.endHour - p.startHour < 4 && 'Works 4 or more hours a day',
    !p.idChecked && 'ID proof checked',
  ].filter(Boolean);
}

module.exports = { unmet };
