import os
from google import genai

# ⚠️ 아래 '여기에_진짜_키를_넣으세요' 글씨를 지우고, Sung-eun님이 발급받은 'AQ'로 시작하는 진짜 키를 넣으세요!
# 예시: api_key="AQabc123XYZ..." (양쪽 큰따옴표는 절대 지우면 안 돼요!)
client = genai.Client(api_key="AQ.Ab8RN6LfDdOKlssLvvPS8Umap-xDs9SK60KH7Rh15neXxfzh0A")

print("🤖 제미나이 서버에 접속하는 중...")

try:
    # 제미나이에게 첫 질문 보내기
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents='안녕 제미나이! 난 웹 크리에이터야. 앞으로 나랑 같이 재밌는 캐릭터 채팅 플랫폼을 만들어보자!',
    )
    
    print("\n💬 제미나이의 답변이 도착했습니다:")
    print(response.text)

except Exception as e:
    print(f"\n❌ 에러가 발생했어요: {e}")