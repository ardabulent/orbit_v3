#!/bin/bash
set -e
cd /opt/orbit-yuk
source ortam.sh

EPOSTA=$(docker exec supabase-db psql -U postgres -d postgres -qAt -c "select u.email from auth.users u join public.organization_memberships m on m.user_id=u.id and m.role='admin' and m.status='active' join public.profiles p on p.id=u.id and not p.must_change_password limit 1")
JETON=$(curl -s "$API_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" -H "Content-Type: application/json" -d "{\"email\":\"$EPOSTA\",\"password\":\"$ORBIT_YEREL_SIFRE\"}" | python3 -c 'import sys,json; print(json.load(sys.stdin).get("access_token",""))')
[ -n "$JETON" ] || { echo "giriş olmadı"; exit 1; }
for cagri in 'answer_question|{"target_question_id":"00000000-0000-0000-0000-0000000000aa","answer_body":"x","add_to_faq":false}' 'save_schedule_template|{"p_organization_id":"00000000-0000-0000-0000-0000000000bb","p_template_id":"00000000-0000-0000-0000-0000000000aa","p_name":"x","p_slots":[]}'; do
  ad=${cagri%%|*}; govde=${cagri#*|}
  printf '%s -> ' "$ad"
  curl -s -o /tmp/yanit.json -w '%{http_code} ' "$API_URL/rest/v1/rpc/$ad" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $JETON" -H "Content-Type: application/json" -d "$govde"
  head -c 200 /tmp/yanit.json; echo
done
