web: sh -c "flask db upgrade && flask bootstrap-prod && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120"
