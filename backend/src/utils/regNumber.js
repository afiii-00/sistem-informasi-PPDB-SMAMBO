export function formatRegistrationNumber(nextSeq) {
  const year = new Date().getFullYear();
  return `REG-${year}-${String(nextSeq).padStart(4, '0')}`;
}

export function generateMessageCode() {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `MSG-${randomDigits}`;
}
