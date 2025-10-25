// frontend/src/emailService.js - EmailJS Configuration and Sender

import emailjs from '@emailjs/browser';

// --- CRITICAL: REPLACE THESE WITH YOUR ACTUAL KEYS ---
// Note: These should match the service linked to spidey.pp.earth616@gmail.com
const EMAILJS_SERVICE_ID = 'service_zvrzc16';    
const EMAILJS_TEMPLATE_ID = 'template_p6od3zl';  
const EMAILJS_PUBLIC_KEY = '9YdbFvkljZ1qUGErN';  

/**
 * Sends a booking confirmation or denial email using the appropriate template ID.
 * * @param {object} bookingData - The booking details (id, status, quantity, commodity).
 * @param {object} userData - The user's information (must contain 'email' and 'username').
 * @param {object} commodityData - The commodity details (price, unit).
 * @param {string} [templateIdOverride] - Optional ID for DENIAL or special alerts.
 */
export const sendConfirmationEmail = (bookingData, userData, commodityData, templateIdOverride = null) => {
    
    // Determine which template to use
    const templateID = templateIdOverride || EMAILJS_TEMPLATE_ID;

    // Calculate total cost (still needed for data even if denied, to fill template)
    const totalCost = commodityData.pricePerUnit * bookingData.quantity;

    // Define parameters matching your EmailJS template variables
    const templateParams = {
        to_email: userData.email, 
        user_name: userData.username,
        booking_id: bookingData.id.substring(0, 8),
        item_name: bookingData.commodity,
        quantity: bookingData.quantity.toFixed(2),
        unit: commodityData.unit,
        // Format cost: "FREE" or actual price
        total_cost: totalCost.toFixed(2) === "0.00" ? "FREE" : `₹${totalCost.toFixed(2)}`,
        // Include the status explicitly
        booking_status: bookingData.status, 
    };

    console.log(`[EmailJS] Attempting to send ${bookingData.status} notification to: ${userData.email} using template: ${templateID}`);

    emailjs.send(
        EMAILJS_SERVICE_ID,
        templateID, // Use the determined template ID
        templateParams,
        EMAILJS_PUBLIC_KEY
    )
    .then((result) => {
        console.log('SUCCESS! Email successfully sent.', result.text);
    }, (error) => {
        console.error('FAILED! Email failed to send:', error.text);
    });
};