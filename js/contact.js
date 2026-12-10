// Contact form: compose an email to Rajesh with the visitor's details
const f = document.getElementById('enquiry');
if (f) f.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(f);
  const subject = 'Project enquiry: ' + d.get('type') + ' (' + d.get('name') + ')';
  const body = 'Name: ' + d.get('name') + '\nEmail: ' + d.get('email') + '\nProject type: ' + d.get('type') + '\n\n' + d.get('msg');
  location.href = 'mailto:rajesh.salipalli@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
});