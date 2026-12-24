import subprocess
import sys

# Use Python to clear the browser localStorage by running a script
# This injects a script into the running frontend dev server

code = """
try:
    localStorage.removeItem('autoctf_state_v2')
    localStorage.removeItem('autoctf_auth_user_v1')
    print('Frontend data cleared from localStorage')
except Exception as e:
    print(f'Error: {e}')
"""

# Write a temp HTML file that clears localStorage when opened
with open('clear_localstorage.html', 'w') as f:
    f.write(f'''<html>
<body onload="clearLocalStorage()">
<script>
function clearLocalStorage() {{
    try {{
        localStorage.removeItem('autoctf_state_v2');
        localStorage.removeItem('autoctf_auth_user_v1');
        alert('AutoCTF frontend data cleared! Refresh the page.');
    }} catch(e) {{
        alert('Error clearing data: ' + e);
    }}
}}
</script>
</body>
</html>''')

print('Created clear_localstorage.html')
print('Open this file in your browser while the frontend is running')
print('Or run: python -m http.server 3000 & then open http://localhost:3000/clear_localstorage.html')