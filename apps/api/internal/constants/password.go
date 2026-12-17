package constants

// PasswordHashCost is the bcrypt cost for new password hashes: 2^12 rounds,
// about a quarter of a second on a server core. Existing hashes keep the cost
// they were made with, which bcrypt reads from the hash.
const PasswordHashCost = 12
