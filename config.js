/* Settings for the staff register pages. This is the only file you edit by hand.
 *
 * API_URL:  your Apps Script web app address (ends in /exec).
 *           Leave it empty to run the pages in preview mode, with sample staff.
 * SITE_URL: the public address of these pages, for example https://staff.rebelzbartending.com/
 *           The QR on each ID card points here. Leave empty to use the address the page is opened from.
 */
window.RBZ_STAFF_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxis8y2SrzNq7BUKSaBBC__DR-Bay5kq3UMf1871oFhyyFOmFOjjx79qOZTEG_ZDMA77A/exec',
  SITE_URL: 'https://rebelzbartending-dotcom.github.io/rebelz-staff/',

  // Printed on the ID cards
  COMPANY: 'Rebelz Events and Promotion Pvt Ltd',
  WEBSITE: 'rebelzbartending.com',
  EMERGENCY_PHONE: '+91 88850 21234',   // printed on the back of every card as the number to call in an emergency
  OFFICE_PHONE: '',            // e.g. '+91 98xxx xxxxx'. Left empty, it is not printed.
  // Your signature on the back of the cards: dark ink for the ivory card, gold ink for the black card.
  // Leave both empty to print a blank signing space instead.
  SIGNATURE: 'assets/signature-dark.png',
  SIGNATURE_LIGHT: 'assets/signature-light.png'
};
