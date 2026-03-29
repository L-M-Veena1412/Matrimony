const EDUCATION_OPTIONS = ['B.E', 'B.Tech', 'MCA', 'MBA', 'B.Com', 'M.Tech', 'MBBS', 'BDS'];
const PROFESSION_OPTIONS = ['Software Engineer', 'Product Manager', 'Doctor', 'Teacher', 'Chartered Accountant', 'Architect', 'Data Analyst', 'HR Manager'];
const LOCATION_OPTIONS = ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Pune', 'Hyderabad', 'Chennai', 'Mumbai'];
const HEIGHT_OPTIONS = ["5'1\"", "5'2\"", "5'3\"", "5'4\"", "5'5\"", "5'6\"", "5'7\"", "5'8\""];
const AGE_OPTIONS = [24, 25, 26, 27, 28, 29, 30, 31];

const normalizeKey = (profile) => {
    const raw = String(profile?._id || profile?.id || profile?.userId || profile?.name || 'profile');
    // Explore duplicates ids as "<id>_2" / "<id>_3"; strip suffix so same person keeps same details.
    return raw.replace(/_\d+$/, '');
};

const hashString = (value) => {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
        hash = ((hash << 5) - hash) + value.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
};

const pickByHash = (options, hash, offset = 0) => options[(hash + offset) % options.length];

const getAgeFromDob = (dob) => {
    if (!dob) return null;
    const birthDate = new Date(dob);
    if (Number.isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age -= 1;
    }
    return age > 0 ? age : null;
};

const cmToFeetInches = (heightCm) => {
    if (!heightCm) return null;
    const cm = Number(heightCm);
    if (!Number.isFinite(cm) || cm <= 0) return null;
    const totalInches = cm / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${feet}'${inches}\"`;
};

export const getProfileDisplayDetails = (profile = {}) => {
    const key = normalizeKey(profile);
    const hash = hashString(key + (profile?.name || ''));

    return {
        age: profile.age || getAgeFromDob(profile.dob) || pickByHash(AGE_OPTIONS, hash, 1),
        height: profile.height || cmToFeetInches(profile.heightCm) || pickByHash(HEIGHT_OPTIONS, hash, 2),
        education: profile.education || pickByHash(EDUCATION_OPTIONS, hash, 3),
        profession: profile.profession || pickByHash(PROFESSION_OPTIONS, hash, 4),
        location: profile.location || pickByHash(LOCATION_OPTIONS, hash, 5),
    };
};
