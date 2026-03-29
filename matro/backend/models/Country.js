const mongoose = require('mongoose');

const countrySchema = mongoose.Schema({
    name: { type: String, required: true },
    code: { type: String, required: true }
}, {
    timestamps: true
});

const Country = mongoose.model('Country', countrySchema);
module.exports = Country;
