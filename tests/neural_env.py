from training.environment import ApexEnv
from gymnasium.utils.env_checker import check_env
import numpy as np
with ApexEnv(randomize=True,max_steps=3) as env:
    check_env(env,skip_render_check=True)
    x,_=env.reset(seed=52)
    y,_=env.reset(seed=52)
    assert np.array_equal(x,y) and env.observation_space.contains(x)
    for i in range(3):
        obs,r,done,trunc,info=env.step([0,1])
        assert not done and trunc==(i==2)
print('Bounded Gym, repeatable seed and timeout passed')
