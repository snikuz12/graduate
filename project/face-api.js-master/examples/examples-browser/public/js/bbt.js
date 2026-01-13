// 클래스 배열 정의: 여기에 있는 이름들은 대상 인물들의 명칭입니다.
const classes = ['amy', 'bernadette', 'howard', 'leonard', 'penny', 'raj', 'sheldon', 'stuart']

// 얼굴 이미지의 URI를 생성하는 함수: 특정 클래스(인물)과 인덱스에 대한 이미지의 URI를 생성합니다.
function getFaceImageUri(className, idx) {
  return `${className}/${className}${idx}.png`
}

// 얼굴 이미지 선택 목록을 렌더링하는 함수: selectListId(선택 목록의 ID), onChange(값 변경시 호출될 함수), initialValue(초기값)을 파라미터로 받아서 HTML 선택 목록을 렌더링합니다.
function renderFaceImageSelectList(selectListId, onChange, initialValue) {
  // 선택 가능한 이미지 인덱스 배열
  const indices = [1, 2, 3, 4, 5]
  
  // select 요소의 자식 요소들을 렌더링하는 함수: 각 클래스(인물)에 대해 optgroup을 생성하고, 그 안에 각 이미지 인덱스에 대한 옵션을 생성합니다.
  function renderChildren(select) {
    classes.forEach(className => {
      const optgroup = document.createElement('optgroup')
      optgroup.label = className
      select.appendChild(optgroup)
      indices.forEach(imageIdx =>
        renderOption(
          optgroup,
          `${className} ${imageIdx}`,
          getFaceImageUri(className, imageIdx)
        )
      )
    })
  }

  // HTML 선택 목록 생성 및 초기화: 렌더링 함수와 초기값을 사용하여 선택 목록을 생성하고 초기화합니다.
  renderSelectList(
    selectListId,
    onChange,
    getFaceImageUri(initialValue.className, initialValue.imageIdx),
    renderChildren
  )
}

// 처음에 각 클래스의 이미지 몇 개를 가져와서 그들의 디스크립터를 계산하는 비동기 함수: numImagesForTraining 개수의 이미지를 각 클래스에서 가져와서 그들의 얼굴 디스크립터를 계산합니다.
async function createBbtFaceMatcher(numImagesForTraining = 1) {
  // 클래스 당 사용 가능한 최대 이미지 수
  const maxAvailableImagesPerClass = 5
  // 훈련에 사용할 이미지 수를 결정 (최대값은 maxAvailableImagesPerClass)
  numImagesForTraining = Math.min(numImagesForTraining, maxAvailableImagesPerClass)

  // 각 클래스에 대해 레이블이 지정된 얼굴 디스크립터 생성: 각 클래스에서 이미지를 가져와 얼굴 디스크립터를 계산하고, 이를 사용하여 레이블이 지정된 얼굴 디스크립터를 생성합니다.
  const labeledFaceDescriptors = await Promise.all(classes.map(
    async className => {
      const descriptors = []
      for (let i = 1; i < (numImagesForTraining + 1); i++) {
        const img = await faceapi.fetchImage(getFaceImageUri(className, i))
        descriptors.push(await faceapi.computeFaceDescriptor(img))
      }

      // 레이블이 지정된 얼굴 디스크립터 인스턴스 생성: 각 클래스의 디스크립터를 사용하여 레이블이 지정된 얼굴 디스크립터 인스턴스를 생성합니다.
      return new faceapi.LabeledFaceDescriptors(
        className,
        descriptors
      )
    }
  ))

  // FaceMatcher 인스턴스 생성 및 반환: 레이블이 지정된 얼굴 디스크립터를 사용하여 FaceMatcher 인스턴스를 생성하고 반환합니다.
  return new faceapi.FaceMatcher(labeledFaceDescriptors)
}
